-- Ordre des rubriques sur l'accueil, propre à chaque personne et visible d'elle seule.
create table public.list_orders (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  ids uuid[] not null check (cardinality(ids) <= 500)
);
alter table public.list_orders enable row level security;
revoke all on public.list_orders from anon, authenticated;
grant select, insert, update on public.list_orders to authenticated;
create policy "son ordre" on public.list_orders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.save_order(ids uuid[]) returns void
language sql security invoker set search_path = '' as $$
  insert into public.list_orders (user_id, ids) values (auth.uid(), ids)
  on conflict (user_id) do update set ids = excluded.ids
$$;
revoke execute on function public.save_order(uuid[]) from public, anon;
grant execute on function public.save_order(uuid[]) to authenticated;
