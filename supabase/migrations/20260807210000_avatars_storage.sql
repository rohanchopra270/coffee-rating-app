-- Coffee Connoisseur — public storage bucket for profile avatars.
--
-- Public (unlike entry-photos): avatars are attribution chrome shown
-- everywhere a user's name appears, so serving them via a plain public URL
-- avoids re-signing a URL on every render. Upload path convention is
-- `${user_id}/avatar.<ext>` with upsert:true, so re-uploading replaces the
-- old file rather than accumulating orphans.

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars_select_public"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "avatars_update_own"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "avatars_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
