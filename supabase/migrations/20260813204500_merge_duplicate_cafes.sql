-- Coffee Connoisseur — one cafe row per real place
--
-- Logging a second coffee somewhere already on the map inserted a second
-- cafe row at byte-identical coordinates (the same search result picked
-- twice). Two beans then render exactly on top of each other, so the newer
-- rating is invisible and the venue's average is split across two pins —
-- which reads as the second rating never saving. Observed with Café Kino
-- (one entry on each of two rows), plus empty duplicates of Starbucks and
-- Lucia's House.
--
-- Prevention lives in upsertCafe (src/app/entries/new/actions.ts), which now
-- reuses a nearby existing cafe. This migration repairs the rows already
-- created and adds the constraint that makes the exact-duplicate case
-- impossible.

-- ========== Merge existing duplicates ==========
-- Duplicate = same trimmed, case-insensitive name at identical coordinates.
-- Deliberately strict: this repairs only the provable "same search result
-- picked twice" case. Merging merely-nearby cafes is a judgement call and is
-- left to the application layer, which can weigh distance and name together.
--
-- Content is preserved, never deleted — entries and wishlist items are
-- repointed at the earliest row for that place, and only the emptied
-- duplicate cafe rows are removed.

create temporary table cafe_merge_map on commit drop as
with ranked as (
  select id,
    row_number() over (partition by lower(trim(name)), lat, lng order by created_at) as rn,
    first_value(id) over (partition by lower(trim(name)), lat, lng order by created_at) as canonical_id
  from public.cafes
)
select id as duplicate_id, canonical_id from ranked where rn > 1;

update public.entries e
set cafe_id = m.canonical_id
from cafe_merge_map m
where e.cafe_id = m.duplicate_id;

update public.wishlist_items w
set cafe_id = m.canonical_id
from cafe_merge_map m
where w.cafe_id = m.duplicate_id;

-- Guard rather than assume: if anything still references a row about to be
-- deleted, fail loudly instead of silently dropping it.
do $$
declare orphaned int;
begin
  select count(*) into orphaned
  from cafe_merge_map m
  where exists (select 1 from public.entries e where e.cafe_id = m.duplicate_id)
     or exists (select 1 from public.wishlist_items w where w.cafe_id = m.duplicate_id);
  if orphaned > 0 then
    raise exception 'Refusing to delete % duplicate cafe(s) that still have activity', orphaned;
  end if;
end $$;

delete from public.cafes where id in (select duplicate_id from cafe_merge_map);

-- ========== Make the exact-duplicate case impossible ==========
-- Same name at the same point can only ever be the same place. Near-misses
-- are left to upsertCafe, which merges same-name pins within ~35m and
-- identical points regardless of name.
create unique index cafes_name_point_unique on public.cafes (lower(trim(name)), lat, lng);
