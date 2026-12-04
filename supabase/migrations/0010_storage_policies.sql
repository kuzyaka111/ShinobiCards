-- 0010: storage policies for character art
insert into storage.buckets (id, name, public)
values ('character-art', 'character-art', false)
on conflict (id) do nothing;

create policy character_art_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'character-art'
    and exists (
      select 1 from public.characters c
      where c.art_path = storage.objects.name
        and public.can_view_character(c.id)
    )
  );

create policy character_art_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'character-art'
    and owner = (select auth.uid())
    and public.can_edit_character(((storage.foldername(name))[1])::uuid)
  );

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

create policy character_art_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'character-art'
    and public.can_edit_character(((storage.foldername(name))[1])::uuid)
  );
