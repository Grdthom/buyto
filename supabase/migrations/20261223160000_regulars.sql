-- Articles récurrents d'une rubrique : ils restent là même quand l'article est acheté ou supprimé.
create table public.regulars (
  list_id uuid not null references public.lists on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  qty text not null default '1' check (char_length(qty) <= 20),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  primary key (list_id, title)
);
alter table public.regulars enable row level security;
revoke all on public.regulars from anon, authenticated;
grant select, delete, insert (list_id, title, qty, note) on public.regulars to authenticated;
create policy "voir les récurrents" on public.regulars for select to authenticated using (private.can_see_list(list_id));
create policy "ajouter un récurrent" on public.regulars for insert to authenticated with check (private.can_see_list(list_id));
create policy "retirer un récurrent" on public.regulars for delete to authenticated using (private.can_see_list(list_id));
alter publication supabase_realtime add table public.regulars;
