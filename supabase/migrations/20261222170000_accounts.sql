-- Comptes : données personnelles, lisibles seulement par leur propriétaire.
-- L'adresse e-mail reste dans auth.users. Les proches ne voient que profiles.name.
create table public.accounts (
  id uuid primary key references public.profiles on delete cascade,
  first_name text not null check (char_length(trim(first_name)) between 1 and 24),
  last_name text not null check (char_length(trim(last_name)) between 1 and 60),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;
grant select on public.accounts to authenticated;
create policy "voir son compte" on public.accounts for select to authenticated using (id = (select auth.uid()));

-- Seule façon d'écrire un compte : profil et compte sont enregistrés ensemble.
create function private.save_account(p_first text, p_last text, p_birth date, p_color text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_birth is null or p_birth > current_date or p_birth < date '1900-01-01' then
    raise exception 'birth_invalid' using errcode = 'P0001';
  end if;
  if p_birth > (current_date - interval '13 years')::date then
    raise exception 'too_young' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, name, color) values (u, trim(p_first), p_color)
    on conflict (id) do update set name = excluded.name;
  insert into public.accounts (id, first_name, last_name, birth_date) values (u, trim(p_first), trim(p_last), p_birth)
    on conflict (id) do update set first_name = excluded.first_name, last_name = excluded.last_name, birth_date = excluded.birth_date;
end $$;

-- Supprime la personne, ses rubriques et ses données.
create function private.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

create function public.save_account(first_name text, last_name text, birth_date date, color text) returns void
language sql security invoker set search_path = '' as $$ select private.save_account(first_name, last_name, birth_date, color) $$;
create function public.delete_account() returns void
language sql security invoker set search_path = '' as $$ select private.delete_account() $$;
revoke execute on function private.save_account(text, text, date, text), private.delete_account(),
  public.save_account(text, text, date, text), public.delete_account() from public, anon;
grant execute on function private.save_account(text, text, date, text), private.delete_account(),
  public.save_account(text, text, date, text), public.delete_account() to authenticated;

-- Public de l'application, par tranche d'âge et sans aucun nom. Hors de l'API.
create view private.audience with (security_invoker = true) as
select case when age < 18 then '13-17' when age < 25 then '18-24' when age < 35 then '25-34' when age < 50 then '35-49'
            when age < 65 then '50-64' else '65 et plus' end as tranche, count(*) as personnes
from (select extract(year from age(current_date, birth_date))::int as age from public.accounts) a
group by 1 order by 1;
revoke all on private.audience from anon, authenticated;
