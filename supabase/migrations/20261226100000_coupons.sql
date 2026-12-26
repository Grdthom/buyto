-- Bons de réduction d'une rubrique : visibles et retirables par les personnes qui la partagent.
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists on delete cascade,
  added_by uuid default auth.uid() references public.profiles on delete set null,
  photo text not null check (char_length(photo) <= 700000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'),
  created_at timestamptz not null default now()
);
create index coupons_list_idx on public.coupons (list_id);
create index coupons_added_by_idx on public.coupons (added_by);
alter table public.coupons enable row level security;
revoke all on public.coupons from anon, authenticated;
grant select, delete, insert (id, list_id, photo) on public.coupons to authenticated;
create policy "voir les bons" on public.coupons for select to authenticated using (private.can_see_list(list_id));
create policy "ajouter un bon" on public.coupons for insert to authenticated
  with check (added_by = (select auth.uid()) and private.can_see_list(list_id));
create policy "retirer un bon" on public.coupons for delete to authenticated using (private.can_see_list(list_id));

create function private.coupon_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.coupons where list_id = new.list_id) >= 30 then
    raise exception 'coupon_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger coupon_limit before insert on public.coupons for each row execute function private.coupon_limit();
alter publication supabase_realtime add table public.coupons;
