-- Coffee Connoisseur — a private, temporary demo for each visitor
--
-- "Try the demo" signs a visitor in anonymously (Supabase Auth) and gives them
-- their own sample data. Anonymous users hold the same `authenticated` role as
-- everyone else, so every rule below that means "real users" has to say so.
--
-- Safe to apply before the app that uses it is deployed.

create or replace function public.is_guest()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

-- ========== Two separate worlds of cafes ==========
-- Cafes are the one thing all users share, so they need splitting: guests see
-- the sample cafes and their own, and nobody else ever sees either.
alter table public.cafes add column is_demo boolean not null default public.is_guest();

drop index public.cafes_name_point_unique;
create unique index cafes_name_point_unique on public.cafes (lower(trim(name)), lat, lng) where not is_demo;

drop policy if exists "cafes_select_authenticated" on public.cafes;
create policy "cafes_select_own_world"
  on public.cafes for select
  to authenticated
  using (
    case when (select public.is_guest())
      then is_demo and (created_by is null or created_by = (select auth.uid()))
      else not is_demo
    end
  );

drop policy if exists "cafes_insert_authenticated" on public.cafes;
create policy "cafes_insert_own_world"
  on public.cafes for insert
  to authenticated
  with check (created_by = (select auth.uid()) and is_demo = (select public.is_guest()));

-- Invented cafes: sample reviews shouldn't be pinned on real businesses.
insert into public.cafes (id, name, lat, lng, address, source, is_demo) values
  ('de300000-0000-4000-8000-000000000001', 'Velvet Espresso Bar', 51.4537, -2.5933, 'Sample cafe', 'manual', true),
  ('de300000-0000-4000-8000-000000000002', 'The Second Pour', 51.4585, -2.5862, 'Sample cafe', 'manual', true),
  ('de300000-0000-4000-8000-000000000003', 'Crema & Crumb', 51.4502, -2.6004, 'Sample cafe', 'manual', true),
  ('de300000-0000-4000-8000-000000000004', 'Burnt Umber Coffee', 51.4612, -2.5978, 'Sample cafe', 'manual', true),
  ('de300000-0000-4000-8000-000000000005', 'The Slow Drip', 51.4478, -2.5870, 'Sample cafe', 'manual', true);

-- ========== Keeping guests out of real clubs and storage ==========
create or replace function public.keep_guests_in_own_clubs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_guest() and not exists (
    select 1 from public.clubs where id = new.club_id and created_by = auth.uid()
  ) then
    raise exception 'Create an account to join a club.';
  end if;
  return new;
end;
$$;

create trigger keep_guests_in_own_clubs
  before insert on public.club_members
  for each row execute function public.keep_guests_in_own_clubs();

-- Restrictive, so these hold whatever the other policies allow.
create policy "guests_cannot_upload"
  on storage.objects as restrictive for insert
  to authenticated
  with check (not (select public.is_guest()));

create policy "guests_cannot_replace_files"
  on storage.objects as restrictive for update
  to authenticated
  using (not (select public.is_guest()));

-- ========== Clearing up ==========
-- Called when a new demo starts, so there's no scheduled job to look after.
-- `is_anonymous` turns false if a guest ever registers, which spares them.
create or replace function public.delete_expired_guests()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guests uuid[];
  v_clubs uuid[];
begin
  select array_agg(id) into v_guests from (
    select id from auth.users
    where is_anonymous and created_at < now() - interval '24 hours'
    order by created_at limit 100
  ) expired;
  if v_guests is null then return; end if;

  select array_agg(id) into v_clubs from public.clubs where created_by = any (v_guests);

  delete from public.entry_clubs where club_id = any (v_clubs);
  delete from public.wishlist_item_clubs where club_id = any (v_clubs);
  delete from public.entries where user_id = any (v_guests);
  delete from public.wishlist_items where user_id = any (v_guests);
  delete from public.club_members where club_id = any (v_clubs) or user_id = any (v_guests);
  delete from public.clubs where id = any (v_clubs);
  delete from public.cafes where is_demo and created_by = any (v_guests);
  delete from public.profiles where id = any (v_guests);
  delete from auth.users where id = any (v_guests) and is_anonymous;
end;
$$;

revoke all on function public.delete_expired_guests() from public, anon, authenticated;

-- ========== Starting a demo ==========
create or replace function public.start_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_club uuid;
begin
  if v_uid is null or not public.is_guest() then
    raise exception 'The demo is only for visitors';
  end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    return;
  end if;

  perform public.delete_expired_guests();

  insert into public.profiles (id, display_name, home_city, bio, go_to_order)
  values (v_uid, 'Guest Connoisseur', 'Bristol', 'Here for the crema.', 'Flat white');

  insert into public.clubs (name, created_by, invite_code)
  values (
    'Demo Tasting Club ' || upper(substr(md5(v_uid::text), 1, 4)),
    v_uid,
    upper(substr(md5(random()::text || v_uid::text), 1, 8))
  )
  returning id into v_club;
  insert into public.club_members (club_id, user_id, role) values (v_club, v_uid, 'owner');

  insert into public.entries (cafe_id, user_id, entry_type, item_name, rating, comment, logged_date, created_at)
  values
    ('de300000-0000-4000-8000-000000000001', v_uid, 'coffee', 'Flat white', 9,
     'Silky, with a hint of hazelnut. I may have written a sonnet.', current_date - 1, now() - interval '1 day'),
    ('de300000-0000-4000-8000-000000000001', v_uid, 'pastry', 'Almond croissant', 8,
     'Shattered on contact, as it should.', current_date - 1, now() - interval '25 hours'),
    ('de300000-0000-4000-8000-000000000002', v_uid, 'coffee', 'Cortado', 7,
     'Distinguished. Ask for the window seat.', current_date - 6, now() - interval '6 days'),
    ('de300000-0000-4000-8000-000000000003', v_uid, 'coffee', 'Batch brew', 4,
     'Perfectly drinkable. The mug did most of the work.', current_date - 15, now() - interval '15 days'),
    ('de300000-0000-4000-8000-000000000004', v_uid, 'coffee', 'Double espresso', 1,
     'We shan''t speak of it.', current_date - 32, now() - interval '32 days');

  insert into public.entry_clubs (entry_id, club_id)
  select id, v_club from public.entries where user_id = v_uid and rating >= 7;

  insert into public.wishlist_items (cafe_id, user_id, note)
  values ('de300000-0000-4000-8000-000000000005', v_uid, 'Pour-over that takes eleven minutes, allegedly');
end;
$$;

revoke all on function public.start_demo() from public, anon;
grant execute on function public.start_demo() to authenticated;
