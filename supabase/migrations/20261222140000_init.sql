-- BuyTo : rubriques partagées ou privées, articles, invitations.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 24),
  color text not null default '#23791a' check (color ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  icon text not null default 'panier' check (char_length(icon) <= 20),
  color text not null default '#23791a' check (color ~ '^#[0-9a-f]{6}$'),
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);
create index lists_owner_idx on public.lists (owner_id);

-- Le propriétaire est toujours membre (ajouté par déclencheur).
create table public.list_members (
  list_id uuid not null references public.lists on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index list_members_user_idx on public.list_members (user_id);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  qty text not null default '1' check (char_length(qty) <= 20),
  note text not null default '' check (char_length(note) <= 120),
  priority boolean not null default false,
  added_by uuid default auth.uid() references public.profiles on delete set null,
  taken_by uuid references public.profiles on delete set null,
  bought boolean not null default false,
  bought_at timestamptz,
  bought_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index items_list_idx on public.items (list_id, bought, created_at desc);
create index items_added_by_idx on public.items (added_by);
create index items_taken_by_idx on public.items (taken_by);
create index items_bought_by_idx on public.items (bought_by);

-- Jamais lisible directement par l'application.
create table private.invites (
  list_id uuid primary key references public.lists on delete cascade,
  code text not null unique,
  expires_at timestamptz not null
);
alter table private.invites enable row level security;

-- Fonctions d'accès : hors de l'API, elles évitent la récursion des règles.
create function private.is_member(l uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.list_members m where m.list_id = l and m.user_id = u)
$$;
create function private.can_see_list(l uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(l, (select auth.uid()))
$$;
create function private.knows(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.list_members me join public.list_members other using (list_id)
    where me.user_id = (select auth.uid()) and other.user_id = u)
$$;
create function private.owns_shared_list(l uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists x where x.id = l and x.owner_id = (select auth.uid()) and not x.is_private)
$$;
create function private.is_owner_of(l uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists x where x.id = l and x.owner_id = u)
$$;

-- Déclencheurs
create function private.list_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.list_members (list_id, user_id) values (new.id, new.owner_id);
  elsif new.is_private and not old.is_private then
    delete from public.list_members where list_id = new.id and user_id <> new.owner_id;
    delete from private.invites where list_id = new.id;
  end if;
  return null;
end $$;
create trigger list_saved after insert or update on public.lists
  for each row execute function private.list_saved();

create function private.member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.items set taken_by = null where list_id = old.list_id and taken_by = old.user_id;
  return null;
end $$;
create trigger member_left after delete on public.list_members
  for each row execute function private.member_left();

-- La date et l'auteur d'un achat sont fixés par le serveur.
create function private.item_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.taken_by is not null and not private.is_member(new.list_id, new.taken_by) then
    new.taken_by := null;
  end if;
  if not new.bought then
    new.bought_at := null; new.bought_by := null;
  elsif tg_op = 'INSERT' or not old.bought then
    new.bought_at := now(); new.bought_by := auth.uid();
  end if;
  return new;
end $$;
create trigger item_saved before insert or update of list_id, taken_by, bought on public.items
  for each row execute function private.item_saved();

-- Invitations
create function private.create_invite(l uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid());
  c text := '';
  i int;
begin
  if not private.owns_shared_list(l) then
    raise exception 'invite_forbidden' using errcode = '42501';
  end if;
  -- octets 6 et 8 d'un uuid v4 non entièrement aléatoires : on les évite
  foreach i in array array[0,1,2,3,4,5,10,11] loop
    c := c || substr(abc, get_byte(b, i) % 32 + 1, 1);
  end loop;
  insert into private.invites as v (list_id, code, expires_at) values (l, c, now() + interval '7 days')
  on conflict (list_id) do update set
    code = case when v.expires_at > now() + interval '1 day' then v.code else excluded.code end,
    expires_at = case when v.expires_at > now() + interval '1 day' then v.expires_at else excluded.expires_at end
  returning code into c;
  return c;
end $$;

create function private.join_list(c text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare l uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select v.list_id into l from private.invites v join public.lists x on x.id = v.list_id
  where v.code = upper(regexp_replace(c, '[^A-Za-z0-9]', '', 'g')) and v.expires_at > now() and not x.is_private;
  if l is null then raise exception 'invite_invalid' using errcode = 'P0001'; end if;
  insert into public.list_members (list_id, user_id) values (l, auth.uid()) on conflict do nothing;
  return l;
end $$;

create function public.create_invite(list_id uuid) returns text
language sql security invoker set search_path = '' as $$ select private.create_invite(list_id) $$;
create function public.join_list(code text) returns uuid
language sql security invoker set search_path = '' as $$ select private.join_list(code) $$;

revoke execute on all functions in schema private from public;
revoke execute on function public.create_invite(uuid), public.join_list(text) from public, anon;
grant execute on function private.is_member(uuid, uuid), private.can_see_list(uuid), private.knows(uuid),
  private.owns_shared_list(uuid), private.is_owner_of(uuid, uuid), private.create_invite(uuid), private.join_list(text) to authenticated;
grant execute on function public.create_invite(uuid), public.join_list(text) to authenticated;

-- Droits : seules les colonnes utiles sont modifiables.
revoke all on public.profiles, public.lists, public.list_members, public.items from anon, authenticated;
grant select on public.profiles, public.lists, public.list_members, public.items to authenticated;
grant insert (name, color), update (name, color) on public.profiles to authenticated;
grant insert (id, name, icon, color, is_private), update (name, icon, color, is_private), delete on public.lists to authenticated;
grant insert (list_id, user_id), delete on public.list_members to authenticated;
grant insert (id, list_id, title, qty, note, priority, taken_by, bought),
  update (list_id, title, qty, note, priority, taken_by, bought), delete on public.items to authenticated;

alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.list_members enable row level security;
alter table public.items enable row level security;

create policy "voir soi et ses proches" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.knows(id));
create policy "créer son profil" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "voir ses rubriques" on public.lists for select to authenticated
  using (owner_id = (select auth.uid()) or private.can_see_list(id));
create policy "créer une rubrique" on public.lists for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "modifier sa rubrique" on public.lists for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "supprimer sa rubrique" on public.lists for delete to authenticated using (owner_id = (select auth.uid()));

create policy "voir les membres" on public.list_members for select to authenticated using (private.can_see_list(list_id));
create policy "ajouter un proche" on public.list_members for insert to authenticated
  with check (private.owns_shared_list(list_id) and private.knows(user_id));
create policy "quitter ou retirer" on public.list_members for delete to authenticated
  using (not private.is_owner_of(list_id, user_id)
    and (user_id = (select auth.uid()) or private.is_owner_of(list_id, (select auth.uid()))));

create policy "voir les articles" on public.items for select to authenticated using (private.can_see_list(list_id));
create policy "ajouter un article" on public.items for insert to authenticated with check (private.can_see_list(list_id));
create policy "modifier un article" on public.items for update to authenticated
  using (private.can_see_list(list_id)) with check (private.can_see_list(list_id));
create policy "supprimer un article" on public.items for delete to authenticated using (private.can_see_list(list_id));

alter publication supabase_realtime add table public.lists, public.list_members, public.items;
