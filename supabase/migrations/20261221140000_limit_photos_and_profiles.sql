-- Coffee Connoisseur — photos and profiles follow the same privacy as entries
--
-- Both were readable by anyone with an account. Entries were always private to
-- their author and clubs, but the photo attached to one, and the name and home
-- city of the person who posted it, were not.

-- The subquery runs under the caller's own RLS, so a photo is readable exactly
-- when its entry is. The folder check stops someone pointing an entry of their
-- own at another person's photo to gain access to it. Your own folder is always
-- readable, which uploads and deletes rely on.
--
-- `to authenticated` matters: this table is shared with the public avatars
-- bucket, and signed-out visitors can't call the functions entries' RLS uses.
drop policy if exists "entry_photos_select_authenticated" on storage.objects;
create policy "entry_photos_select_visible_entries"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'entry-photos'
    and (
      (storage.foldername(objects.name))[1] = auth.uid()::text
      or exists (
        select 1 from public.entries e
        where e.photo_url = objects.name
          and e.user_id::text = (storage.foldername(objects.name))[1]
      )
    )
  );

-- SECURITY DEFINER for the same reason as is_club_member: it reads
-- club_members without re-triggering that table's policy.
create or replace function public.shares_club_with(p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members mine
    join public.club_members theirs on theirs.club_id = mine.club_id
    where mine.user_id = auth.uid() and theirs.user_id = p_user_id
  );
$$;

revoke execute on function public.shares_club_with(uuid) from public, anon;
grant execute on function public.shares_club_with(uuid) to authenticated;

drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_self_or_fellow_members"
  on public.profiles for select
  using (id = auth.uid() or public.shares_club_with(id));
