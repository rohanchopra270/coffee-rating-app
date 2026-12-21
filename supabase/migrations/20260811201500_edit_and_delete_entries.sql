-- Coffee Connoisseur — editing and deleting posted entries
--
-- Entries and wishlist items could be created but never changed or removed.
-- RLS already permitted UPDATE/DELETE by the author (entries_update_own /
-- entries_delete_own, added in 20260810150200); what was missing was a way
-- to change an entry's *shares* atomically, and a delete that doesn't trip
-- over the share rows' foreign keys.

-- ========== ON DELETE CASCADE on the share join tables ==========
-- Without this, deleting an entry fails with a foreign-key violation
-- whenever it has been shared to a club — the caller would have to remember
-- to delete entry_clubs rows first, which is exactly the kind of ordering
-- requirement that gets forgotten at one call site and corrupts the rest.
-- The share row has no meaning once its entry is gone.

alter table public.entry_clubs
  drop constraint entry_clubs_entry_id_fkey,
  add constraint entry_clubs_entry_id_fkey
    foreign key (entry_id) references public.entries(id) on delete cascade;

alter table public.wishlist_item_clubs
  drop constraint wishlist_item_clubs_wishlist_item_id_fkey,
  add constraint wishlist_item_clubs_wishlist_item_id_fkey
    foreign key (wishlist_item_id) references public.wishlist_items(id) on delete cascade;

-- ========== Atomic update-with-shares ==========
-- Mirrors create_entry (20260810150200): the row and its share set have to
-- move together, and "replace the shares" is a delete+insert that must not
-- be observable half-done. Re-validates membership for the same reason
-- create_entry does — SECURITY DEFINER bypasses RLS, so entry_clubs'
-- own insert policy never runs for these inserts.

create or replace function public.update_entry(
  p_entry_id uuid,
  p_entry_type text,
  p_item_name text,
  p_rating integer,
  p_comment text,
  p_photo_url text,
  p_logged_date date,
  p_club_ids uuid[]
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

revoke all on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[]) from public;
grant execute on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[]) to authenticated;
revoke execute on function public.update_entry(uuid, text, text, integer, text, text, date, uuid[]) from anon;

create or replace function public.update_wishlist_item(
  p_wishlist_item_id uuid,
  p_note text,
  p_club_ids uuid[]
)
returns public.wishlist_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.wishlist_items;
  v_club_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.wishlist_items where id = p_wishlist_item_id and user_id = auth.uid()
  ) then
    raise exception 'Not your wishlist item';
  end if;

  if p_club_ids is not null then
    foreach v_club_id in array p_club_ids loop
      if not public.is_club_member(v_club_id) then
        raise exception 'Not a member of the selected club';
      end if;
    end loop;
  end if;

  update public.wishlist_items set note = p_note
  where id = p_wishlist_item_id
  returning * into v_item;

  delete from public.wishlist_item_clubs where wishlist_item_id = p_wishlist_item_id;

  if p_club_ids is not null then
    insert into public.wishlist_item_clubs (wishlist_item_id, club_id)
    select p_wishlist_item_id, x from unnest(p_club_ids) as x
    on conflict do nothing;
  end if;

  return v_item;
end;
$$;

revoke all on function public.update_wishlist_item(uuid, text, uuid[]) from public;
grant execute on function public.update_wishlist_item(uuid, text, uuid[]) to authenticated;
revoke execute on function public.update_wishlist_item(uuid, text, uuid[]) from anon;
