-- Fix: infinite recursion in the club_members RLS policy (Postgres 42P17).
--
-- The spec's #rls section expresses every rule as
--   exists (select 1 from club_members m where m.club_id = <table>.club_id
--           and m.user_id = auth.uid())
-- which is correct as prose but not implementable literally: the policy ON
-- club_members itself contains a SELECT on club_members, so evaluating it
-- re-triggers the same policy forever. Postgres detects the cycle and
-- errors, which took down not just club_members but every policy that
-- probes it (clubs, entries, wishlist_items) — i.e. the whole app.
--
-- Standard remedy: do the membership lookup inside a SECURITY DEFINER
-- function. It bypasses RLS, so the cycle is broken; it takes the club id
-- as an argument and always resolves the user from auth.uid(), so it can't
-- be used to probe another user's memberships.

create or replace function public.is_club_member(p_club_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_club_owner(p_club_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

revoke execute on function public.is_club_member(uuid) from public, anon;
revoke execute on function public.is_club_owner(uuid) from public, anon;
grant execute on function public.is_club_member(uuid) to authenticated;
grant execute on function public.is_club_owner(uuid) to authenticated;

-- Rebuild every policy that did the recursive lookup.

drop policy if exists "club_members_select_fellow_members" on public.club_members;
create policy "club_members_select_fellow_members"
  on public.club_members for select
  using (public.is_club_member(club_id));

drop policy if exists "clubs_select_members" on public.clubs;
create policy "clubs_select_members"
  on public.clubs for select
  using (public.is_club_member(id));

drop policy if exists "clubs_update_owner" on public.clubs;
create policy "clubs_update_owner"
  on public.clubs for update
  using (public.is_club_owner(id));

drop policy if exists "entries_select_club_members" on public.entries;
create policy "entries_select_club_members"
  on public.entries for select
  using (public.is_club_member(club_id));

drop policy if exists "entries_insert_own" on public.entries;
create policy "entries_insert_own"
  on public.entries for insert
  with check (user_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists "entries_update_own" on public.entries;
create policy "entries_update_own"
  on public.entries for update
  using (user_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists "entries_delete_own" on public.entries;
create policy "entries_delete_own"
  on public.entries for delete
  using (user_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists "wishlist_items_select_club_members" on public.wishlist_items;
create policy "wishlist_items_select_club_members"
  on public.wishlist_items for select
  using (public.is_club_member(club_id));

drop policy if exists "wishlist_items_insert_own" on public.wishlist_items;
create policy "wishlist_items_insert_own"
  on public.wishlist_items for insert
  with check (user_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists "wishlist_items_update_own" on public.wishlist_items;
create policy "wishlist_items_update_own"
  on public.wishlist_items for update
  using (user_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists "wishlist_items_delete_own" on public.wishlist_items;
create policy "wishlist_items_delete_own"
  on public.wishlist_items for delete
  using (user_id = auth.uid() and public.is_club_member(club_id));
