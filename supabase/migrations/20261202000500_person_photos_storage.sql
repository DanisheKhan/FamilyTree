-- Public storage bucket for ancestor & family member portraits

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'person-photos',
  'person-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists person_photos_select_public on storage.objects;
create policy person_photos_select_public
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'person-photos');

drop policy if exists person_photos_insert_editor_admin on storage.objects;
create policy person_photos_insert_editor_admin
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'person-photos'
    and (select private.my_role()) in ('editor', 'admin')
  );

drop policy if exists person_photos_update_editor_admin on storage.objects;
create policy person_photos_update_editor_admin
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'person-photos'
    and (select private.my_role()) in ('editor', 'admin')
  )
  with check (
    bucket_id = 'person-photos'
    and (select private.my_role()) in ('editor', 'admin')
  );

drop policy if exists person_photos_delete_editor_admin on storage.objects;
create policy person_photos_delete_editor_admin
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'person-photos'
    and (select private.my_role()) in ('editor', 'admin')
  );
