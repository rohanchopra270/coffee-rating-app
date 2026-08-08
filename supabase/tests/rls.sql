-- Coffee Grindr — RLS verification
--
-- Run against a NON-PRODUCTION database, or on an empty one: it seeds fixed
-- ids and deletes them at the end. Every check prints got vs expected.
--
-- Run with the Supabase MCP `execute_sql`, the SQL editor, or psql.
-- This exists because the app's whole privacy model is RLS — a policy that
-- silently over-shares looks identical to a working app from the outside,
-- and TypeScript/ESLint/next build cannot see any of it. The infinite
-- recursion this suite originally caught (see migration
-- 20260807200000_fix_rls_infinite_recursion.sql) broke every page and was
-- invisible to all three.

begin;

-- ---------- seed ----------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('aaaaaaaa-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rls-test-a@example.com','x',now(),now(),now()),
  ('bbbbbbbb-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rls-test-b@example.com','x',now(),now(),now())
on conflict (id) do nothing;

insert into public.profiles (id, display_name) values
  ('aaaaaaaa-0000-4000-8000-000000000001','RLS Test A'),
  ('bbbbbbbb-0000-4000-8000-000000000002','RLS Test B')
on conflict (id) do nothing;

insert into public.clubs (id, name, created_by, invite_code) values
  ('cccccccc-0000-4000-8000-00000000000a','Club A','aaaaaaaa-0000-4000-8000-000000000001','TESTAAAA'),
  ('cccccccc-0000-4000-8000-00000000000b','Club B','bbbbbbbb-0000-4000-8000-000000000002','TESTBBBB')
on conflict (id) do nothing;

insert into public.club_members (club_id, user_id, role) values
  ('cccccccc-0000-4000-8000-00000000000a','aaaaaaaa-0000-4000-8000-000000000001','owner'),
  ('cccccccc-0000-4000-8000-00000000000b','bbbbbbbb-0000-4000-8000-000000000002','owner')
on conflict do nothing;

insert into public.cafes (id, name, lat, lng, source, created_by) values
  ('dddddddd-0000-4000-8000-00000000000c','Shared Test Cafe',51.45,-2.59,'manual','aaaaaaaa-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.entries (id, cafe_id, club_id, user_id, entry_type, item_name, rating) values
  ('eeeeeeee-0000-4000-8000-00000000000a','dddddddd-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000a','aaaaaaaa-0000-4000-8000-000000000001','coffee','A flat white',9),
  ('eeeeeeee-0000-4000-8000-00000000000b','dddddddd-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000b','bbbbbbbb-0000-4000-8000-000000000002','coffee','B cortado',4)
on conflict (id) do nothing;

insert into public.wishlist_items (id, cafe_id, club_id, user_id, note) values
  ('ffffffff-0000-4000-8000-00000000000a','dddddddd-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000a','aaaaaaaa-0000-4000-8000-000000000001','A note')
on conflict (id) do nothing;

-- ---------- reads, as user A ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

select 'A sees own club entry' as check, count(*)::int as got, 1 as expected
  from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000a'
union all
select 'A blocked from B club entry', count(*)::int, 0
  from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000b'
union all
select 'A sees only own club', count(*)::int, 1 from public.clubs
union all
select 'A sees only own membership', count(*)::int, 1 from public.club_members
union all
select 'A sees global cafe', count(*)::int, 1 from public.cafes
union all
select 'A sees all profiles (attribution)', count(*)::int, 2 from public.profiles
union all
-- Cafe detail page / Feed / Map all embed clubs(name) onto entries — that
-- embed is itself RLS-gated by clubs_select_members, so confirm it
-- actually resolves rather than silently dropping rows.
select 'clubs(name) embed resolves for every entry A can see',
  (select count(*) from public.entries e join public.clubs c on c.id = e.club_id
   where e.cafe_id = 'dddddddd-0000-4000-8000-00000000000c')::int,
  1
union all
select 'A sees wishlist item on shared cafe', count(*)::int, 1
  from public.wishlist_items where cafe_id = 'dddddddd-0000-4000-8000-00000000000c';

-- ---------- writes, as user A ----------
do $$
begin
  insert into public.entries (cafe_id, club_id, user_id, entry_type, item_name, rating)
  values ('dddddddd-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000b',
          'aaaaaaaa-0000-4000-8000-000000000001','coffee','should not exist',1);
  raise exception 'FAIL: A inserted into B''s club';
exception when insufficient_privilege then
  raise notice 'PASS: cross-club insert blocked';
end $$;

do $$
begin
  insert into public.entries (cafe_id, club_id, user_id, entry_type, item_name, rating)
  values ('dddddddd-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000a',
          'bbbbbbbb-0000-4000-8000-000000000002','coffee','forged author',1);
  raise exception 'FAIL: A forged an entry authored by B';
exception when insufficient_privilege then
  raise notice 'PASS: author forgery blocked';
end $$;

update public.entries set item_name = 'hacked' where id = 'eeeeeeee-0000-4000-8000-00000000000b';
update public.profiles set display_name = 'hacked' where id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- ---------- club RPCs ----------
do $$
begin
  perform public.join_club('NOSUCHCODE');
  raise exception 'FAIL: invalid invite code accepted';
exception when others then
  if sqlerrm = 'Invalid invite code' then raise notice 'PASS: invalid code rejected';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

select 'A joins B club by code' as check, name as got, 'Club B' as expected
  from public.join_club('TESTBBBB');

do $$
begin
  perform public.regenerate_invite_code('cccccccc-0000-4000-8000-00000000000b');
  raise exception 'FAIL: non-owner rotated invite code';
exception when others then
  if sqlerrm like 'Only the club owner%' then raise notice 'PASS: non-owner rotation blocked';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

select 'owner can rotate own club code' as check,
       (invite_code <> 'TESTAAAA') as got, true as expected
  from public.regenerate_invite_code('cccccccc-0000-4000-8000-00000000000a');

-- ---------- avatars bucket, as user A ----------
insert into storage.objects (bucket_id, name, owner)
values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg', 'aaaaaaaa-0000-4000-8000-000000000001');

do $$
begin
  insert into storage.objects (bucket_id, name, owner)
  values ('avatars', 'bbbbbbbb-0000-4000-8000-000000000002/avatar.jpg', 'aaaaaaaa-0000-4000-8000-000000000001');
  raise exception 'FAIL: A wrote into B''s avatar folder';
exception when insufficient_privilege then
  raise notice 'PASS: cross-user avatar write blocked';
end $$;

select 'A can read own avatar' as check, count(*)::int as got, 1 as expected
  from storage.objects where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg';

-- ---------- privileged confirmation ----------
-- Note: run these in their own statement. `is_club_member` is STABLE, so
-- within a single multi-branch query every branch shares one snapshot and
-- won't observe memberships written earlier in that same query.
reset role;
select 'no forged/hacked rows exist' as check, count(*)::int as got, 0 as expected
  from public.entries where item_name in ('should not exist','forged author','hacked');

-- anon (unauthenticated) read check — the bucket is public.
set local role anon;
select 'anon can read avatar (public bucket)' as check, count(*)::int as got, 1 as expected
  from storage.objects where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg';
reset role;

-- ---------- cleanup ----------
-- storage.objects has a direct-delete guard trigger; these rows were
-- inserted directly (no real file behind them), so bypass it for cleanup.
set local session_replication_role = replica;
delete from storage.objects where bucket_id = 'avatars' and name like 'aaaaaaaa-0000-4000-8000-000000000001/%';
set local session_replication_role = default;

delete from public.entries where cafe_id = 'dddddddd-0000-4000-8000-00000000000c';
delete from public.wishlist_items where cafe_id = 'dddddddd-0000-4000-8000-00000000000c';
delete from public.cafes where id = 'dddddddd-0000-4000-8000-00000000000c';
delete from public.club_members where club_id in
  ('cccccccc-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
delete from public.clubs where id in
  ('cccccccc-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
delete from public.profiles where id in
  ('aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002');
delete from auth.users where id in
  ('aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002');

commit;
