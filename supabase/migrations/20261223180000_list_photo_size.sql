-- Les images de rubrique couvrent désormais tout le bandeau : on les garde plus grandes.
alter table public.lists drop constraint lists_photo_check;
alter table public.lists add constraint lists_photo_check
  check (photo is null or (char_length(photo) <= 300000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'));
