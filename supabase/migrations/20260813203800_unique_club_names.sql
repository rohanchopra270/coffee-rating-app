-- Coffee Connoisseur — one club per name
--
-- Repeated taps on "Create club" produced three identical clubs seconds
-- apart (14:30:16, :19, :20). Nothing stopped it: create_club only retried
-- on invite_code collisions, and the name was never checked at all.
--
-- Two layers, because either alone is insufficient:
--   * a unique index, which is the only thing that actually closes the race
--     between two in-flight submissions;
--   * an explicit pre-check in create_club, so the user gets a sentence
--     instead of a raw Postgres constraint-violation string.

-- ========== Clean up the existing accidental duplicates ==========
-- Scoped deliberately narrowly: only rows that are exact case-insensitive
-- name duplicates, are NOT the earliest of their name (the one the user
-- meant to create is kept), and carry no activity whatsoever — no entries
-- shared, no wishlist items shared, and no members other than the creator.
-- A duplicate that someone had already joined or logged to is left alone;
-- the index below would then fail loudly rather than this migration quietly
-- destroying something real.
with ranked as (
  select id, row_number() over (partition by lower(name) order by created_at) as rn
  from public.clubs
),
deletable as (
  select r.id from ranked r
  where r.rn > 1
    and not exists (select 1 from public.entry_clubs ec where ec.club_id = r.id)
    and not exists (select 1 from public.wishlist_item_clubs wc where wc.club_id = r.id)
    and (select count(*) from public.club_members m where m.club_id = r.id) <= 1
)
delete from public.club_members where club_id in (select id from deletable);

with ranked as (
  select id, row_number() over (partition by lower(name) order by created_at) as rn
  from public.clubs
),
deletable as (
  select r.id from ranked r
  where r.rn > 1
    and not exists (select 1 from public.entry_clubs ec where ec.club_id = r.id)
    and not exists (select 1 from public.wishlist_item_clubs wc where wc.club_id = r.id)
    and not exists (select 1 from public.club_members m where m.club_id = r.id)
)
delete from public.clubs where id in (select id from deletable);

-- ========== Enforce uniqueness ==========
-- Case-insensitive: "SoS Coffee Club" and "sos coffee club" are the same
-- club to a human, and letting both exist would recreate the confusion this
-- migration is meant to end. Trimmed for the same reason.
create unique index clubs_name_unique_ci on public.clubs (lower(trim(name)));

-- ========== create_club: check the name, and say so plainly ==========
create or replace function public.create_club(p_name text)
returns public.clubs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club public.clubs;
  v_code text;
  v_name text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  v_name := trim(coalesce(p_name, ''));

  if length(v_name) = 0 then
    raise exception 'Club name is required';
  end if;

  -- Checked up front so the common case produces a readable message rather
  -- than a constraint violation. The unique index below is still what makes
  -- this safe under concurrency — this check alone would lose the race
  -- between two rapid submissions, which is exactly how the duplicates got
  -- created in the first place.
  if exists (select 1 from public.clubs where lower(trim(name)) = lower(v_name)) then
    raise exception 'A club called "%" already exists. Pick a different name.', v_name;
  end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    begin
      insert into public.clubs (name, created_by, invite_code)
      values (v_name, auth.uid(), v_code)
      returning * into v_club;
      exit;
    exception
      when unique_violation then
        -- Two different unique constraints can land here. A name collision
        -- means a concurrent request won the race, and retrying would spin
        -- forever; only an invite_code collision is worth another attempt.
        if sqlerrm like '%clubs_name_unique_ci%' then
          raise exception 'A club called "%" already exists. Pick a different name.', v_name;
        end if;
    end;
  end loop;

  insert into public.club_members (club_id, user_id, role)
  values (v_club.id, auth.uid(), 'owner');

  return v_club;
end;
$$;

revoke all on function public.create_club(text) from public;
grant execute on function public.create_club(text) to authenticated;
revoke execute on function public.create_club(text) from anon;
