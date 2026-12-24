-- Code secret d'une rubrique, propre à chaque personne : on ne garde que son empreinte, visible d'elle seule.
create table public.list_locks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  list_id uuid not null references public.lists on delete cascade,
  salt text not null check (char_length(salt) <= 64),
  hash text not null check (char_length(hash) = 64),
  primary key (user_id, list_id)
);
create index list_locks_list_idx on public.list_locks (list_id);
alter table public.list_locks enable row level security;
revoke all on public.list_locks from anon, authenticated;
grant select, delete, insert (list_id, salt, hash) on public.list_locks to authenticated;
create policy "voir ses codes" on public.list_locks for select to authenticated using (user_id = (select auth.uid()));
create policy "poser un code" on public.list_locks for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_list(list_id));
create policy "retirer son code" on public.list_locks for delete to authenticated using (user_id = (select auth.uid()));
