-- Coffee Connoisseur — storage bucket for entry photos
-- Per build guide #build-steps: "Create a Storage bucket for entry photos."
--
-- Upload path convention: entry photos must be uploaded under a path
-- prefixed with the uploader's own auth.uid(), e.g. `${user_id}/${uuid}.jpg`,
-- since these policies scope write access to that folder.

insert into storage.buckets (id, name, public)
values ('entry-photos', 'entry-photos', false)
on conflict (id) do nothing;

create policy "entry_photos_select_authenticated"
  on storage.objects for select
  using (bucket_id = 'entry-photos' and auth.role() = 'authenticated');

create policy "entry_photos_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'entry-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "entry_photos_update_own"
  on storage.objects for update
  using (
    bucket_id = 'entry-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "entry_photos_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'entry-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
