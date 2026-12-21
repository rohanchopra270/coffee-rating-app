-- Coffee Connoisseur — personal "My Map" entries + multi-club sharing
--
-- Until now every entry/wishlist item belonged to exactly one club
-- (entries.club_id, not null in practice). This migration replaces that
-- with a share model: an entry belongs to its author, and is additionally
-- visible to zero or more clubs via a join table. Zero clubs = visible only
-- to the author on their personal "My Map". One or more = also visible to
-- every member of those clubs.
--
-- This lets "My Map" (my own entries, whether shared or not) and a specific
-- club's feed (anyone's entries shared to that club) coexist as two
-- different, overlapping views over the same rows, rather than the old
-- model where every entry belonged to exactly one club and a user with no
-- club couldn't log anything at all.
--
-- entries/wishlist_items have 0 rows in production, so this drops club_id
-- outright rather than carrying a deprecated column forward.

-- ========== Drop the club_id-based policies before dropping the column ==========
-- (a policy expression referencing a column blocks dropping that column)

drop policy if exists "entries_select_club_members" on public.entries;
drop policy if exists "entries_insert_own" on public.entries;
drop policy if exists "entries_update_own" on public.entries;
drop policy if exists "entries_delete_own" on public.entries;

drop policy if exists "wishlist_items_select_club_members" on public.wishlist_items;
drop policy if exists "wishlist_items_insert_own" on public.wishlist_items;
drop policy if exists "wishlist_items_update_own" on public.wishlist_items;
drop policy if exists "wishlist_items_delete_own" on public.wishlist_items;

alter table public.entries drop column club_id;
alter table public.wishlist_items drop column club_id;

-- ========== Join tables: which clubs an entry/wishlist item is shared to ==========

create table public.entry_clubs (
  entry_id      uuid not null references public.entries(id),
  club_id       uuid not null references public.clubs(id),
  created_at    timestamptz not null default now(),
  primary key (entry_id, club_id)
);

create table public.wishlist_item_clubs (
  wishlist_item_id  uuid not null references public.wishlist_items(id),
  club_id           uuid not null references public.clubs(id),
  created_at        timestamptz not null default now(),
  primary key (wishlist_item_id, club_id)
);

create index entry_clubs_club_id_idx on public.entry_clubs(club_id);
create index wishlist_item_clubs_club_id_idx on public.wishlist_item_clubs(club_id);

alter table public.entry_clubs enable row level security;
alter table public.wishlist_item_clubs enable row level security;

-- ========== Helper functions ==========
-- Same recursion-avoidance as is_club_member (migration
-- 20260807200000_fix_rls_infinite_recursion.sql): entries' SELECT policy
-- needs to check entry_clubs, and entry_clubs' SELECT policy needs to check
-- entries (to let an author see every club their own entry is shared to).
-- Written as direct subqueries, that's mutual recursion across two tables
-- instead of the original single-table cycle — same 42P17 failure mode.
-- SECURITY DEFINER breaks it here exactly as it did there: every query
-- inside these functions runs as the function owner, bypassing RLS
-- entirely, so evaluating one never re-triggers the other's policy.

create or replace function public.owns_entry(p_entry_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.entries
    where id = p_entry_id and user_id = auth.uid()
  );
$$;

create or replace function public.can_view_entry(p_entry_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.owns_entry(p_entry_id)
    or exists (
      select 1 from public.entry_clubs ec
      where ec.entry_id = p_entry_id
        and public.is_club_member(ec.club_id)
    );
$$;

create or replace function public.owns_wishlist_item(p_wishlist_item_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.wishlist_items
    where id = p_wishlist_item_id and user_id = auth.uid()
  );
$$;

create or replace function public.can_view_wishlist_item(p_wishlist_item_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.owns_wishlist_item(p_wishlist_item_id)
    or exists (
      select 1 from public.wishlist_item_clubs wc
      where wc.wishlist_item_id = p_wishlist_item_id
        and public.is_club_member(wc.club_id)
    );
$$;

revoke execute on function public.owns_entry(uuid) from public, anon;
revoke execute on function public.can_view_entry(uuid) from public, anon;
revoke execute on function public.owns_wishlist_item(uuid) from public, anon;
revoke execute on function public.can_view_wishlist_item(uuid) from public, anon;
grant execute on function public.owns_entry(uuid) to authenticated;
grant execute on function public.can_view_entry(uuid) to authenticated;
grant execute on function public.owns_wishlist_item(uuid) to authenticated;
grant execute on function public.can_view_wishlist_item(uuid) to authenticated;

-- ========== entries / wishlist_items: rebuilt policies ==========
-- Visible to the author always (personal "My Map" entries have no
-- entry_clubs rows at all and are otherwise invisible to anyone else).
-- Writable only by the author — sharing itself is a separate grant, done
-- through entry_clubs below, not through entries.

create policy "entries_select_own_or_shared"
  on public.entries for select
  using (public.can_view_entry(id));

create policy "entries_insert_own"
  on public.entries for insert
  with check (user_id = auth.uid());

create policy "entries_update_own"
  on public.entries for update
  using (user_id = auth.uid());

create policy "entries_delete_own"
  on public.entries for delete
  using (user_id = auth.uid());

create policy "wishlist_items_select_own_or_shared"
  on public.wishlist_items for select
  using (public.can_view_wishlist_item(id));

create policy "wishlist_items_insert_own"
  on public.wishlist_items for insert
  with check (user_id = auth.uid());

create policy "wishlist_items_update_own"
  on public.wishlist_items for update
  using (user_id = auth.uid());

create policy "wishlist_items_delete_own"
  on public.wishlist_items for delete
  using (user_id = auth.uid());

-- ========== entry_clubs / wishlist_item_clubs: who can see/create a share ==========
-- select: the entry's own author (so they can see every club they shared
-- it to), or a member of the specific club that row targets — a fellow
-- club member never learns an entry was ALSO shared to some other club
-- they don't belong to, only that it's in the club(s) they share.
-- insert/delete: only the entry's author, and only into a club they're
-- actually a member of (checked again here even though create_entry/
-- create_wishlist_item below validate the same thing — this is what stops
-- a direct table write from bypassing that check).

create policy "entry_clubs_select"
  on public.entry_clubs for select
  using (public.owns_entry(entry_id) or public.is_club_member(club_id));

create policy "entry_clubs_insert"
  on public.entry_clubs for insert
  with check (public.owns_entry(entry_id) and public.is_club_member(club_id));

create policy "entry_clubs_delete"
  on public.entry_clubs for delete
  using (public.owns_entry(entry_id));

create policy "wishlist_item_clubs_select"
  on public.wishlist_item_clubs for select
  using (public.owns_wishlist_item(wishlist_item_id) or public.is_club_member(club_id));

create policy "wishlist_item_clubs_insert"
  on public.wishlist_item_clubs for insert
  with check (public.owns_wishlist_item(wishlist_item_id) and public.is_club_member(club_id));

create policy "wishlist_item_clubs_delete"
  on public.wishlist_item_clubs for delete
  using (public.owns_wishlist_item(wishlist_item_id));

-- ========== Atomic create-with-shares RPCs ==========
-- An entry plus its share list has to land as one transaction — a plain
-- client-side .insert() into entries followed by a second .insert() into
-- entry_clubs is two separate REST calls with no atomicity between them,
-- so a mid-way failure would leave an entry with the wrong shares (or none).
-- Same SECURITY DEFINER RPC pattern as create_club/join_club
-- (20260807190000_club_rpc_functions.sql): each does its own authorization
-- from auth.uid() internally, since SECURITY DEFINER bypasses RLS entirely
-- — p_club_ids is re-validated against real membership here even though
-- entry_clubs' own insert policy would also catch it, because this
-- function's inserts don't go through that policy at all.

create or replace function public.create_entry(
  p_cafe_id uuid,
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

  if p_club_ids is not null then
    foreach v_club_id in array p_club_ids loop
      if not public.is_club_member(v_club_id) then
        raise exception 'Not a member of the selected club';
      end if;
    end loop;
  end if;

  insert into public.entries
    (cafe_id, user_id, entry_type, item_name, rating, comment, photo_url, logged_date)
  values
    (p_cafe_id, auth.uid(), p_entry_type, p_item_name, p_rating, p_comment, p_photo_url,
     coalesce(p_logged_date, current_date))
  returning * into v_entry;

  if p_club_ids is not null then
    insert into public.entry_clubs (entry_id, club_id)
    select v_entry.id, x from unnest(p_club_ids) as x
    on conflict do nothing;
  end if;

  return v_entry;
end;
$$;

revoke all on function public.create_entry(uuid, text, text, integer, text, text, date, uuid[]) from public;
grant execute on function public.create_entry(uuid, text, text, integer, text, text, date, uuid[]) to authenticated;
revoke execute on function public.create_entry(uuid, text, text, integer, text, text, date, uuid[]) from anon;

create or replace function public.create_wishlist_item(
  p_cafe_id uuid,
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

  if p_club_ids is not null then
    foreach v_club_id in array p_club_ids loop
      if not public.is_club_member(v_club_id) then
        raise exception 'Not a member of the selected club';
      end if;
    end loop;
  end if;

  insert into public.wishlist_items (cafe_id, user_id, note)
  values (p_cafe_id, auth.uid(), p_note)
  returning * into v_item;

  if p_club_ids is not null then
    insert into public.wishlist_item_clubs (wishlist_item_id, club_id)
    select v_item.id, x from unnest(p_club_ids) as x
    on conflict do nothing;
  end if;

  return v_item;
end;
$$;

revoke all on function public.create_wishlist_item(uuid, text, uuid[]) from public;
grant execute on function public.create_wishlist_item(uuid, text, uuid[]) to authenticated;
revoke execute on function public.create_wishlist_item(uuid, text, uuid[]) from anon;
