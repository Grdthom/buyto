-- Image d'une rubrique (logo de magasin, photo…) : rangée avec la rubrique, donc protégée par les mêmes règles.
alter table public.lists
  add column photo text check (photo is null or (char_length(photo) <= 80000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')),
  add column photo_at timestamptz;
grant insert (photo), update (photo) on public.lists to authenticated;
create trigger photo_saved before insert or update of photo on public.lists
  for each row execute function private.photo_saved();
