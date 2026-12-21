-- Coffee Connoisseur — let the club owner rename or delete a club
--
-- Same SECURITY DEFINER RPC pattern as create_club/join_club/
-- regenerate_invite_code (20260807190000_club_rpc_functions.sql,
-- 20260813203800_unique_club_names.sql): each does its own authorization
-- from auth.uid() and raises a plain-English exception on failure, rather
-- than relying on RLS's silent zero-row no-op (that silence is exactly what
-- let the duplicate-club bug through before create_club got its own
-- pre-check).

-- clubs itself had no delete policy at all (only select/insert/update from
-- the original schema migration) — added here so the RPC's internal delete
-- is actually permitted, and as defense in depth against a direct
-- client-side delete bypassing the RPC's checks.
create policy "clubs_delete_owner"
  on public.clubs for delete
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = clubs.id
        and m.user_id = auth.uid()
        and m.role = 'owner'
    )
  );

create or replace function public.rename_club(p_club_id uuid, p_name text)
returns public.clubs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club public.clubs;
  v_name text;
begin
  if not exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Only the club owner can rename this club';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if length(v_name) = 0 then
    raise exception 'Club name is required';
  end if;

  if exists (
    select 1 from public.clubs
    where lower(trim(name)) = lower(v_name) and id != p_club_id
  ) then
    raise exception 'A club called "%" already exists. Pick a different name.', v_name;
  end if;

  update public.clubs set name = v_name where id = p_club_id
  returning * into v_club;

  return v_club;
end;
$$;

revoke all on function public.rename_club(uuid, text) from public;
grant execute on function public.rename_club(uuid, text) to authenticated;
revoke execute on function public.rename_club(uuid, text) from anon;

-- Deletes the club and its membership/share rows. Entries and wishlist
-- items themselves are untouched — they belong to their author independent
-- of any club (spec #summary: "every entry always lands on the author's own
-- My Map"), so deleting a club only ever revokes sharing, the same as an
-- author un-sharing one entry at a time via entry_clubs_delete, just for
-- every entry/wishlist item shared to this club at once.
create or replace function public.delete_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Only the club owner can delete this club';
  end if;

  delete from public.entry_clubs where club_id = p_club_id;
  delete from public.wishlist_item_clubs where club_id = p_club_id;
  delete from public.club_members where club_id = p_club_id;
  delete from public.clubs where id = p_club_id;
end;
$$;

revoke all on function public.delete_club(uuid) from public;
grant execute on function public.delete_club(uuid) to authenticated;
revoke execute on function public.delete_club(uuid) from anon;
