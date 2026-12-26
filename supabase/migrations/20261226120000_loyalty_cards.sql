-- Les cartes de fidélité se rangent avec les bons : mêmes droits, une colonne pour les distinguer.
alter table public.coupons add column kind text not null default 'coupon' check (kind in ('coupon', 'card'));
grant insert (kind) on public.coupons to authenticated;

create or replace function private.coupon_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.coupons where list_id = new.list_id and kind = new.kind) >= 30 then
    raise exception 'coupon_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
