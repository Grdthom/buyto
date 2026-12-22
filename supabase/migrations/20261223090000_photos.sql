-- Photo de profil : petite image JPEG rangée avec le profil, donc protégée par les mêmes règles
-- (visible par soi et par ses proches) et effacée avec le compte.
alter table public.profiles
  add column photo text check (photo is null or (char_length(photo) <= 80000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')),
  add column photo_at timestamptz;
grant update (photo) on public.profiles to authenticated;

-- photo_at permet à l'application de ne retélécharger que les photos qui ont changé.
create function private.photo_saved() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.photo_at := case when new.photo is null then null else clock_timestamp() end;
  return new;
end $$;
create trigger photo_saved before update of photo on public.profiles
  for each row execute function private.photo_saved();
