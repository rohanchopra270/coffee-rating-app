-- Coffee Connoisseur — leave a club, and move an entry to another cafe
--
-- Safe to apply before the app that uses it is deployed: update_entry's new
-- argument is optional, so the older build's calls still resolve.

-- ========== Leaving a club ==========
-- The leaver's shares go with them. Otherwise their entries would stay visible
-- to people they've parted from, and they couldn't even edit those entries:
-- update_entry re-validates every club in the share set, and would refuse.
--
-- Ownership passes to the longest-standing remaining member, so a club is
-- never left with nobody able to rename it, rotate its code or delete it. The
-- last member can't leave, because the club would become unreachable while
-- still holding its (unique) name — deleting it is the honest option.
create or replace function public.leave_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_successor uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  -- Two members leaving at once could each pick the other as successor.
  perform 1 from public.clubs where id = p_club_id for update;

  select role into v_role from public.club_members
  where club_id = p_club_id and user_id = auth.uid();
  if not found then
    raise exception 'You are not a member of this club';
  end if;

  select user_id into v_successor from public.club_members
  where club_id = p_club_id and user_id <> auth.uid()
  order by joined_at, user_id
  limit 1;
  if v_successor is null then
    raise exception 'You are the only member. Delete the club instead.';
  end if;

  if v_role = 'owner' and not exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id <> auth.uid() and role = 'owner'
  ) then
    update public.club_members set role = 'owner'
    where club_id = p_club_id and user_id = v_successor;
  end if;

  delete from public.entry_clubs ec
  using public.entries e
  where ec.entry_id = e.id and ec.club_id = p_club_id and e.user_id = auth.uid();

  delete from public.wishlist_item_clubs wc
  using public.wishlist_items w
  where wc.wishlist_item_id = w.id and wc.club_id = p_club_id and w.user_id = auth.uid();

  delete from public.club_members where club_id = p_club_id and user_id = auth.uid();
end;
$$;

revoke all on function public.leave_club(uuid) from public;
grant execute on function public.leave_club(uuid) to authenticated;
revoke execute on function public.leave_club(uuid) from anon;

-- ========== Membership changes only through the RPCs ==========
-- These two predate the RPCs. The insert policy checked only that the row was
-- your own, not the club or the role, so anyone who had ever learned a club's
-- id could add themselves back without an invite code, as its owner. The
-- delete policy would skip everything leave_club does. The RPCs are SECURITY
-- DEFINER and need neither.
drop policy if exists "club_members_insert_self" on public.club_members;
drop policy if exists "club_members_delete_self" on public.club_members;

-- ========== Moving an entry ==========
-- Dropped rather than replaced: adding an argument makes an overload, and two
-- candidates matching the same call is an error in PostgREST.
drop function public.update_entry(uuid, text, text, integer, text, text, date, uuid[]);

create function public.update_entry(
  p_entry_id uuid,
  p_entry_type text,
  p_item_name text,
  p_rating integer,
  p_comment text,
  p_photo_url text,
  p_logged_date date,
  p_club_ids uuid[],
  p_cafe_id uuid default null  -- null keeps the current cafe
)
returns public.entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.entries;
  v_club_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.entries where id = p_entry_id and user_id = auth.uid()
  ) then
    raise exception 'Not your entry';
  end if;

  if p_club_ids is not null then
    foreach v_club_id in array p_club_ids loop
      if not public.is_club_member(v_club_id) then
        raise exception 'Not a member of the selected club';
      end if;
    end loop;
  end if;

  update public.entries set
    cafe_id     = coalesce(p_cafe_id, cafe_id),
    entry_type  = p_entry_type,
    item_name   = p_item_name,
    rating      = p_rating,
    comment     = p_comment,
    photo_url   = p_photo_url,
    logged_date = coalesce(p_logged_date, logged_date)
  where id = p_entry_id
  returning * into v_entry;

  delete from public.entry_clubs where entry_id = p_entry_id;

  if p_club_ids is not null then
    insert into public.entry_clubs (entry_id, club_id)
    select p_entry_id, x from unnest(p_club_ids) as x
    on conflict do nothing;
  end if;

  return v_entry;
end;
$$;

revoke all on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[], uuid) from public;
grant execute on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[], uuid) to authenticated;
revoke execute on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[], uuid) from anon;
