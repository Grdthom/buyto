-- Invitations à accepter ou refuser : plus personne n'est ajouté à une rubrique sans son accord.
create table public.invitations (
  list_id uuid not null references public.lists on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index invitations_user_idx on public.invitations (user_id);
alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select, delete on public.invitations to authenticated;
create policy "voir ses invitations" on public.invitations for select to authenticated
  using (user_id = (select auth.uid()) or private.is_owner_of(list_id, (select auth.uid())));
create policy "annuler ou écarter" on public.invitations for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_owner_of(list_id, (select auth.uid())));

-- Fin de l'ajout direct.
revoke insert on public.list_members from authenticated;
drop policy "ajouter un proche" on public.list_members;

create function private.member_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invitations where list_id = new.list_id and user_id = new.user_id;
  return null;
end $$;
create trigger member_joined after insert on public.list_members
  for each row execute function private.member_joined();

create or replace function private.list_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.list_members (list_id, user_id) values (new.id, new.owner_id);
  elsif new.is_private and not old.is_private then
    delete from public.list_members where list_id = new.id and user_id <> new.owner_id;
    delete from public.invitations where list_id = new.id;
    delete from private.invites where list_id = new.id;
  end if;
  return null;
end $$;

create function private.invite_person(l uuid, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.owns_shared_list(l) or not private.knows(u) then
    raise exception 'invite_forbidden' using errcode = '42501';
  end if;
  if not private.is_member(l, u) then
    insert into public.invitations (list_id, user_id) values (l, u) on conflict do nothing;
  end if;
end $$;

create function private.respond_invitation(l uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invitations where list_id = l and user_id = auth.uid();
  if not found then raise exception 'invite_invalid' using errcode = 'P0001'; end if;
  if accept then
    insert into public.list_members (list_id, user_id)
    select x.id, auth.uid() from public.lists x where x.id = l and not x.is_private
    on conflict do nothing;
  end if;
end $$;

-- Ce que voit la personne invitée avant de répondre : la rubrique et qui l'invite, rien d'autre.
create function private.my_invitations() returns table (list_id uuid, list_name text, inviter text, photo text)
language sql stable security definer set search_path = '' as $$
  select x.id, x.name, p.name, p.photo
  from public.invitations i join public.lists x on x.id = i.list_id join public.profiles p on p.id = x.owner_id
  where i.user_id = auth.uid() and not x.is_private
  order by i.created_at
$$;
create function private.preview_invite(c text) returns table (list_id uuid, list_name text, inviter text, photo text, member boolean)
language sql stable security definer set search_path = '' as $$
  select x.id, x.name, p.name, p.photo, private.is_member(x.id, auth.uid())
  from private.invites v join public.lists x on x.id = v.list_id join public.profiles p on p.id = x.owner_id
  where auth.uid() is not null and not x.is_private and v.expires_at > now()
    and v.code = upper(regexp_replace(c, '[^A-Za-z0-9]', '', 'g'))
$$;

create function public.invite_person(list_id uuid, user_id uuid) returns void
language sql security invoker set search_path = '' as $$ select private.invite_person(list_id, user_id) $$;
create function public.respond_invitation(list_id uuid, accept boolean) returns void
language sql security invoker set search_path = '' as $$ select private.respond_invitation(list_id, accept) $$;
create function public.my_invitations() returns table (list_id uuid, list_name text, inviter text, photo text)
language sql stable security invoker set search_path = '' as $$ select * from private.my_invitations() $$;
create function public.preview_invite(code text) returns table (list_id uuid, list_name text, inviter text, photo text, member boolean)
language sql stable security invoker set search_path = '' as $$ select * from private.preview_invite(code) $$;

revoke execute on function private.invite_person(uuid, uuid), private.respond_invitation(uuid, boolean), private.my_invitations(), private.preview_invite(text),
  public.invite_person(uuid, uuid), public.respond_invitation(uuid, boolean), public.my_invitations(), public.preview_invite(text) from public, anon;
grant execute on function private.invite_person(uuid, uuid), private.respond_invitation(uuid, boolean), private.my_invitations(), private.preview_invite(text),
  public.invite_person(uuid, uuid), public.respond_invitation(uuid, boolean), public.my_invitations(), public.preview_invite(text) to authenticated;

alter publication supabase_realtime add table public.invitations;
