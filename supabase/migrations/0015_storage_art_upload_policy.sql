-- 0015: simplify character art upload policy
-- The insert policy required storage.objects.owner to already equal auth.uid(),
-- but the storage service fills owner after the WITH CHECK, so every upload was
-- rejected. Folder id + can_edit_character() is sufficient authorization.
drop policy if exists character_art_insert on storage.objects;
create policy character_art_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'character-art'
    and public.can_edit_character(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists character_art_update on storage.objects;
create policy character_art_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'character-art'
    and public.can_edit_character(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'character-art'
    and public.can_edit_character(((storage.foldername(name))[1])::uuid)
  );
