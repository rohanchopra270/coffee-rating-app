-- Coffee Connoisseur — RLS verification
--
-- Run against a NON-PRODUCTION database, or on an empty one: it seeds fixed
-- ids and deletes them at the end. Each check raises and aborts the whole
-- script the moment one fails, so a clean run to "RLS suite completed" at
-- the bottom is itself the pass signal — no output to eyeball.
--
-- Run with the Supabase MCP `execute_sql`, the SQL editor, or psql.
-- This exists because the app's whole privacy model is RLS — a policy that
-- silently over-shares looks identical to a working app from the outside,
-- and TypeScript/ESLint/next build cannot see any of it. The infinite
-- recursion this suite originally caught (see migration
-- 20260807200000_fix_rls_infinite_recursion.sql) broke every page and was
-- invisible to all three; migration 20260810150200 introduced the same
-- risk again in a new shape (entries ⇄ entry_clubs mutual recursion) —
-- see the "personal + multi-club sharing" section below for that check.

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

-- eeee...a: A's entry, shared to Club A
-- eeee...b: B's entry, shared to Club B
-- eeee...c: A's entry, personal only (My Map, no entry_clubs row at all)
-- eeee...d: B's entry, shared to BOTH clubs — probes the cross-club
-- privacy property below. It must be B's, not A's: the entry_clubs select
-- policy always lets an entry's own author see every club they shared it
-- to, regardless of which club — so testing this from A's side only means
-- something if A is a fellow club member on it, not its author.
insert into public.entries (id, cafe_id, user_id, entry_type, item_name, rating) values
  ('eeeeeeee-0000-4000-8000-00000000000a','dddddddd-0000-4000-8000-00000000000c','aaaaaaaa-0000-4000-8000-000000000001','coffee','A flat white',9),
  ('eeeeeeee-0000-4000-8000-00000000000b','dddddddd-0000-4000-8000-00000000000c','bbbbbbbb-0000-4000-8000-000000000002','coffee','B cortado',4),
  ('eeeeeeee-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000c','aaaaaaaa-0000-4000-8000-000000000001','coffee','A personal pour-over',8),
  ('eeeeeeee-0000-4000-8000-00000000000d','dddddddd-0000-4000-8000-00000000000c','bbbbbbbb-0000-4000-8000-000000000002','coffee','B multi-club croissant',6)
on conflict (id) do nothing;

insert into public.entry_clubs (entry_id, club_id) values
  ('eeeeeeee-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000a'),
  ('eeeeeeee-0000-4000-8000-00000000000b','cccccccc-0000-4000-8000-00000000000b'),
  ('eeeeeeee-0000-4000-8000-00000000000d','cccccccc-0000-4000-8000-00000000000a'),
  ('eeeeeeee-0000-4000-8000-00000000000d','cccccccc-0000-4000-8000-00000000000b')
on conflict do nothing;

insert into public.wishlist_items (id, cafe_id, user_id, note) values
  ('ffffffff-0000-4000-8000-00000000000a','dddddddd-0000-4000-8000-00000000000c','aaaaaaaa-0000-4000-8000-000000000001','A note')
on conflict (id) do nothing;

insert into public.wishlist_item_clubs (wishlist_item_id, club_id) values
  ('ffffffff-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000a')
on conflict do nothing;

-- Two of B's photos: one on an entry shared to Club A, one on a Club B entry.
update public.entries set photo_url = 'bbbbbbbb-0000-4000-8000-000000000002/shared.jpg' where id = 'eeeeeeee-0000-4000-8000-00000000000d';
update public.entries set photo_url = 'bbbbbbbb-0000-4000-8000-000000000002/private.jpg' where id = 'eeeeeeee-0000-4000-8000-00000000000b';
insert into storage.objects (bucket_id, name, owner) values
  ('entry-photos','bbbbbbbb-0000-4000-8000-000000000002/shared.jpg','bbbbbbbb-0000-4000-8000-000000000002'),
  ('entry-photos','bbbbbbbb-0000-4000-8000-000000000002/private.jpg','bbbbbbbb-0000-4000-8000-000000000002');

-- ---------- reads, as user A (member of Club A only, so far) ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

do $$
declare r record;
begin
  for r in
    select 'A sees own club-shared entry' as check, count(*)::int as got, 1 as expected
      from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000a'
    union all
    select 'A sees own personal (My Map) entry', count(*)::int, 1
      from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000c'
    union all
    select 'A sees B''s multi-club entry (shared to Club A)', count(*)::int, 1
      from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000d'
    union all
    select 'A blocked from B''s club-B entry (not a member yet)', count(*)::int, 0
      from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000b'
    union all
    select 'A sees only own club', count(*)::int, 1 from public.clubs
    union all
    select 'A sees only own membership', count(*)::int, 1 from public.club_members
    union all
    -- Scoped to the test cafe: cafes are globally readable (not
    -- club-scoped), so an unscoped count would depend on whatever else
    -- happens to exist in the target database.
    select 'A sees the test cafe (global read)', count(*)::int, 1
      from public.cafes where id = 'dddddddd-0000-4000-8000-00000000000c'
    union all
    select 'A sees only own profile while sharing no club with B', count(*)::int, 1 from public.profiles
      where id in ('aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002')
    union all
    -- Privacy property (spec #rls "entry_clubs_select"): A is only a
    -- member of Club A, so on B's multi-club entry (shared to both), A
    -- must see just the Club A share row — never learn it was ALSO
    -- shared to Club B.
    select 'A sees only the Club-A share row on the multi-club entry',
      (select count(*) from public.entry_clubs where entry_id = 'eeeeeeee-0000-4000-8000-00000000000d')::int,
      1
    union all
    select 'A sees wishlist item shared to Club A', count(*)::int, 1
      from public.wishlist_items where cafe_id = 'dddddddd-0000-4000-8000-00000000000c'
  loop
    if r.got <> r.expected then
      raise exception 'FAIL: % -- got % expected %', r.check, r.got, r.expected;
    else
      raise notice 'PASS: % (got %)', r.check, r.got;
    end if;
  end loop;
end $$;

-- ---------- photos, as user A ----------
do $$
declare got int;
begin
  select count(*)::int into got from storage.objects where bucket_id = 'entry-photos' and name like '%/shared.jpg';
  if got <> 1 then raise exception 'FAIL: A cannot see the photo on an entry shared with them, got %', got; end if;
  select count(*)::int into got from storage.objects where bucket_id = 'entry-photos' and name like '%/private.jpg';
  if got <> 0 then raise exception 'FAIL: A sees a photo from a club they are not in'; end if;

  -- Claiming someone's photo on your own entry must not unlock it.
  update public.entries set photo_url = 'bbbbbbbb-0000-4000-8000-000000000002/private.jpg' where id = 'eeeeeeee-0000-4000-8000-00000000000c';
  select count(*)::int into got from storage.objects where bucket_id = 'entry-photos' and name like '%/private.jpg';
  if got <> 0 then raise exception 'FAIL: A unlocked B''s photo through an entry of their own'; end if;
  raise notice 'PASS: photos are visible only with their entry';
end $$;

-- ---------- writes, as user A ----------
do $$
begin
  insert into public.entries (cafe_id, user_id, entry_type, item_name, rating)
  values ('dddddddd-0000-4000-8000-00000000000c','bbbbbbbb-0000-4000-8000-000000000002','coffee','forged author',1);
  raise exception 'FAIL: A forged an entry authored by B';
exception when insufficient_privilege then
  raise notice 'PASS: author forgery blocked';
end $$;

do $$
begin
  -- A owns this entry, but isn't a member of Club B — sharing into a club
  -- you don't belong to must fail even for your own entry.
  insert into public.entry_clubs (entry_id, club_id)
  values ('eeeeeeee-0000-4000-8000-00000000000c','cccccccc-0000-4000-8000-00000000000b');
  raise exception 'FAIL: A shared into a club A is not a member of';
exception when insufficient_privilege then
  raise notice 'PASS: cross-club share blocked';
end $$;

do $$
begin
  -- A belongs to Club A, but doesn't own B's entry — sharing someone
  -- else's entry into your own club must fail.
  insert into public.entry_clubs (entry_id, club_id)
  values ('eeeeeeee-0000-4000-8000-00000000000b','cccccccc-0000-4000-8000-00000000000a');
  raise exception 'FAIL: A shared an entry A does not own';
exception when insufficient_privilege then
  raise notice 'PASS: sharing someone else''s entry blocked';
end $$;

update public.entries set item_name = 'hacked' where id = 'eeeeeeee-0000-4000-8000-00000000000b';
update public.profiles set display_name = 'hacked' where id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- ---------- create_entry / create_wishlist_item RPCs, as user A ----------
-- Same atomic-insert-with-shares pattern as create_club (migration
-- 20260807190000_club_rpc_functions.sql), extended to entries/wishlist —
-- each of the four share-target shapes the entry wizard offers.
do $$
declare v_id uuid;
begin
  select id into v_id from public.create_entry('dddddddd-0000-4000-8000-00000000000c','coffee','RPC personal brew',7,null,null,current_date,'{}');
  if v_id is null then raise exception 'FAIL: create_entry (personal) returned no id'; end if;
  raise notice 'PASS: create_entry personal-only';

  select id into v_id from public.create_entry('dddddddd-0000-4000-8000-00000000000c','coffee','RPC single-club brew',7,null,null,current_date,
    array['cccccccc-0000-4000-8000-00000000000a']::uuid[]);
  if v_id is null then raise exception 'FAIL: create_entry (single club) returned no id'; end if;
  raise notice 'PASS: create_entry single-club';

  select id into v_id from public.create_wishlist_item('dddddddd-0000-4000-8000-00000000000c','RPC wishlist note','{}');
  if v_id is null then raise exception 'FAIL: create_wishlist_item returned no id'; end if;
  raise notice 'PASS: create_wishlist_item personal-only';
end $$;

do $$
begin
  perform public.create_entry('dddddddd-0000-4000-8000-00000000000c','coffee','should not exist',1,null,null,current_date,
    array['cccccccc-0000-4000-8000-00000000000b']::uuid[]);
  raise exception 'FAIL: create_entry accepted a club A is not a member of';
exception when others then
  if sqlerrm = 'Not a member of the selected club' then raise notice 'PASS: create_entry rejects non-member club';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

-- ---------- club RPCs ----------
do $$
begin
  perform public.join_club('NOSUCHCODE');
  raise exception 'FAIL: invalid invite code accepted';
exception when others then
  if sqlerrm = 'Invalid invite code' then raise notice 'PASS: invalid code rejected';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

do $$
declare v_name text;
begin
  select name into v_name from public.join_club('TESTBBBB');
  if v_name <> 'Club B' then raise exception 'FAIL: joined wrong club, got %', v_name; end if;
  raise notice 'PASS: A joined Club B by code';
end $$;

-- Now that A is a member of both clubs, visibility should widen accordingly.
do $$
declare got int;
begin
  select count(*)::int into got from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000b';
  if got <> 1 then raise exception 'FAIL: A still can''t see B''s club-B entry after joining, got %', got; end if;
  raise notice 'PASS: A now sees B''s club-B entry';

  select count(*)::int into got from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002';
  if got <> 1 then raise exception 'FAIL: A can''t see a fellow member''s profile'; end if;
  raise notice 'PASS: fellow members see each other''s profiles';

  select count(*)::int into got from public.entry_clubs where entry_id = 'eeeeeeee-0000-4000-8000-00000000000d';
  if got <> 2 then raise exception 'FAIL: A should see both share rows now, got %', got; end if;
  raise notice 'PASS: A now sees both share rows on the multi-club entry';
end $$;

do $$
begin
  perform public.regenerate_invite_code('cccccccc-0000-4000-8000-00000000000b');
  raise exception 'FAIL: non-owner rotated invite code';
exception when others then
  if sqlerrm like 'Only the club owner%' then raise notice 'PASS: non-owner rotation blocked';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

do $$
declare v_code text;
begin
  select invite_code into v_code from public.regenerate_invite_code('cccccccc-0000-4000-8000-00000000000a');
  if v_code = 'TESTAAAA' then raise exception 'FAIL: owner rotation did not change the code'; end if;
  raise notice 'PASS: owner rotated own club code';
end $$;

-- ---------- moving an entry, as user A ----------
do $$
declare v_cafe uuid; v_entry public.entries;
begin
  insert into public.cafes (id, name, lat, lng, source, created_by) values
    ('dddddddd-0000-4000-8000-00000000000d','Second Test Cafe',51.46,-2.60,'manual',auth.uid())
  returning id into v_cafe;

  select * into v_entry from public.update_entry('eeeeeeee-0000-4000-8000-00000000000c','coffee','A personal pour-over',8,null,null,current_date,'{}');
  if v_entry.cafe_id <> 'dddddddd-0000-4000-8000-00000000000c' then raise exception 'FAIL: edit without a cafe moved the entry'; end if;

  select * into v_entry from public.update_entry('eeeeeeee-0000-4000-8000-00000000000c','coffee','A personal pour-over',8,null,null,current_date,'{}',v_cafe);
  if v_entry.cafe_id <> v_cafe then raise exception 'FAIL: entry did not move'; end if;
  raise notice 'PASS: author can move own entry';
end $$;

do $$
begin
  perform public.update_entry('eeeeeeee-0000-4000-8000-00000000000b','coffee','hacked',1,null,null,current_date,'{}','dddddddd-0000-4000-8000-00000000000d');
  raise exception 'FAIL: A moved B''s entry';
exception when others then
  if sqlerrm = 'Not your entry' then raise notice 'PASS: moving someone else''s entry blocked';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

-- ---------- leaving clubs ----------
do $$
begin
  perform public.leave_club('cccccccc-0000-4000-8000-00000000000a');
  raise exception 'FAIL: the only member left a club';
exception when others then
  if sqlerrm like 'You are the only member%' then raise notice 'PASS: only member must delete instead';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

-- A (a member of Club B by now) shares into it, then leaves.
insert into public.entry_clubs (entry_id, club_id)
values ('eeeeeeee-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
insert into public.wishlist_item_clubs (wishlist_item_id, club_id)
values ('ffffffff-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
select public.leave_club('cccccccc-0000-4000-8000-00000000000b');

do $$
declare got int;
begin
  select count(*)::int into got from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000b';
  if got <> 0 then raise exception 'FAIL: A still sees Club B entries after leaving'; end if;
  select count(*)::int into got from public.entry_clubs where entry_id = 'eeeeeeee-0000-4000-8000-00000000000a';
  if got <> 1 then raise exception 'FAIL: only the Club A share should remain, got %', got; end if;
  select count(*)::int into got from public.wishlist_item_clubs where wishlist_item_id = 'ffffffff-0000-4000-8000-00000000000a';
  if got <> 1 then raise exception 'FAIL: only the Club A wishlist share should remain, got %', got; end if;
  select count(*)::int into got from public.entries where id = 'eeeeeeee-0000-4000-8000-00000000000a';
  if got <> 1 then raise exception 'FAIL: leaving deleted A''s own entry'; end if;
  raise notice 'PASS: leaving un-shares from that club only and keeps own entries';
end $$;

do $$
begin
  insert into public.club_members (club_id, user_id, role)
  values ('cccccccc-0000-4000-8000-00000000000b','aaaaaaaa-0000-4000-8000-000000000001','owner');
  raise exception 'FAIL: A let themselves back in as owner';
exception when insufficient_privilege then
  raise notice 'PASS: no rejoining without an invite code';
end $$;

-- An owner leaving hands the club to the remaining member.
select public.join_club('TESTBBBB');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select public.leave_club('cccccccc-0000-4000-8000-00000000000b');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
  if not public.is_club_owner('cccccccc-0000-4000-8000-00000000000b') then
    raise exception 'FAIL: ownership did not pass on';
  end if;
  raise notice 'PASS: ownership passes to the longest-standing member';
end $$;

-- ---------- cafes belong to whoever added them ----------
do $$
declare got int;
begin
  update public.cafes set name = 'Renamed by A' where id = 'dddddddd-0000-4000-8000-00000000000d';
  get diagnostics got = row_count;
  if got <> 1 then raise exception 'FAIL: A cannot rename a cafe they added'; end if;
end $$;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare got int;
begin
  update public.cafes set name = 'hacked', lat = 0 where id = 'dddddddd-0000-4000-8000-00000000000d';
  get diagnostics got = row_count;
  if got <> 0 then raise exception 'FAIL: B renamed a cafe A added'; end if;
  raise notice 'PASS: only the creator can rename or move a cafe';
end $$;

-- ---------- demo visitors ----------
reset role;
insert into auth.users (id, aud, role, is_anonymous, created_at) values
  ('99999999-0000-4000-8000-000000000001','authenticated','authenticated',true,now()),
  ('99999999-0000-4000-8000-000000000002','authenticated','authenticated',true,now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"99999999-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":true}';
select public.start_demo();
select public.start_demo(); -- a double tap must not seed twice

do $$
declare got int;
begin
  select count(*)::int into got from public.entries;
  if got <> 5 then raise exception 'FAIL: guest should see exactly their 5 sample entries, got %', got; end if;
  select count(*)::int into got from public.cafes where not is_demo;
  if got <> 0 then raise exception 'FAIL: guest sees % real cafes', got; end if;
  select count(*)::int into got from public.cafes;
  if got <> 5 then raise exception 'FAIL: guest should see the 5 sample cafes, got %', got; end if;
  select count(*)::int into got from public.profiles;
  if got <> 1 then raise exception 'FAIL: guest sees % profiles', got; end if;
  select count(*)::int into got from public.clubs;
  if got <> 1 then raise exception 'FAIL: guest sees % clubs', got; end if;
  raise notice 'PASS: a guest sees only their own sample world';
end $$;

do $$
begin
  perform public.join_club('TESTBBBB');
  raise exception 'FAIL: guest joined a real club';
exception when others then
  if sqlerrm like 'Create an account%' then raise notice 'PASS: guests cannot join real clubs';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

do $$
begin
  insert into storage.objects (bucket_id, name) values ('entry-photos','99999999-0000-4000-8000-000000000001/x.jpg');
  raise exception 'FAIL: guest uploaded a file';
exception when insufficient_privilege then
  raise notice 'PASS: guests cannot upload files';
end $$;

do $$
begin
  insert into public.cafes (name, lat, lng, source, created_by, is_demo)
  values ('Sneaky', 1, 1, 'manual', auth.uid(), false);
  raise exception 'FAIL: guest added a cafe to the real map';
exception when insufficient_privilege then
  raise notice 'PASS: guests cannot add to the real map';
end $$;

-- Same name and place as a real cafe: allowed, and invisible outside the demo.
insert into public.cafes (name, lat, lng, source, created_by)
values ('Shared Test Cafe', 51.45, -2.59, 'manual', auth.uid());

do $$
declare got int;
begin
  update public.cafes set name = 'hacked' where created_by is null;
  get diagnostics got = row_count;
  if got <> 0 then raise exception 'FAIL: guest renamed a shared sample cafe'; end if;
end $$;

set local request.jwt.claims = '{"sub":"99999999-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":true}';
do $$
declare got int;
begin
  select count(*)::int into got from public.cafes;
  if got <> 5 then raise exception 'FAIL: one guest sees another''s cafe'; end if;
  select count(*)::int into got from public.entries;
  if got <> 0 then raise exception 'FAIL: one guest sees another''s entries'; end if;
  raise notice 'PASS: guests cannot see each other';
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare got int;
begin
  select count(*)::int into got from public.cafes where is_demo;
  if got <> 0 then raise exception 'FAIL: a real user sees % demo cafes', got; end if;
  raise notice 'PASS: real users never see demo cafes';
end $$;

do $$
begin
  perform public.start_demo();
  raise exception 'FAIL: a real account was filled with demo data';
exception when others then
  if sqlerrm = 'The demo is only for visitors' then raise notice 'PASS: real accounts cannot start a demo';
  else raise exception 'FAIL: unexpected error %', sqlerrm; end if;
end $$;

do $$
begin
  perform public.delete_expired_guests();
  raise exception 'FAIL: a user could run the clean-up';
exception when insufficient_privilege then
  raise notice 'PASS: users cannot run the clean-up';
end $$;

reset role;
update auth.users set created_at = now() - interval '25 hours' where id = '99999999-0000-4000-8000-000000000001';
select public.delete_expired_guests();
do $$
declare got int;
begin
  select count(*)::int into got from auth.users where id = '99999999-0000-4000-8000-000000000001';
  if got <> 0 then raise exception 'FAIL: expired guest still exists'; end if;
  select count(*)::int into got from public.entries where user_id = '99999999-0000-4000-8000-000000000001';
  if got <> 0 then raise exception 'FAIL: expired guest left entries behind'; end if;
  select count(*)::int into got from auth.users where id in
    ('99999999-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002');
  if got <> 3 then raise exception 'FAIL: clean-up removed someone it should not have'; end if;
  select count(*)::int into got from public.cafes where is_demo;
  if got <> 5 then raise exception 'FAIL: sample cafes should survive, got %', got; end if;
  raise notice 'PASS: only expired guests are cleared away';
end $$;
delete from auth.users where id = '99999999-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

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

do $$
declare got int;
begin
  select count(*)::int into got from storage.objects where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg';
  if got <> 1 then raise exception 'FAIL: A cannot read own avatar, got %', got; end if;
  raise notice 'PASS: A can read own avatar';
end $$;

-- ---------- privileged confirmation ----------
-- Note: run these in their own statement. `is_club_member` is STABLE, so
-- within a single multi-branch query every branch shares one snapshot and
-- won't observe memberships written earlier in that same query.
reset role;
do $$
declare got int;
begin
  select count(*)::int into got from public.entries where item_name in ('should not exist','forged author','hacked');
  if got <> 0 then raise exception 'FAIL: forged/hacked rows exist, got %', got; end if;
  raise notice 'PASS: no forged/hacked rows exist';

  select count(*)::int into got from public.entry_clubs
    where (entry_id = 'eeeeeeee-0000-4000-8000-00000000000c' and club_id = 'cccccccc-0000-4000-8000-00000000000b')
       or (entry_id = 'eeeeeeee-0000-4000-8000-00000000000b' and club_id = 'cccccccc-0000-4000-8000-00000000000a');
  if got <> 0 then raise exception 'FAIL: cross-club/cross-owner share rows exist, got %', got; end if;
  raise notice 'PASS: no cross-club/cross-owner share rows exist';
end $$;

-- anon (unauthenticated) read check — the bucket is public.
set local role anon;
do $$
declare got int;
begin
  select count(*)::int into got from storage.objects where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg';
  if got <> 1 then raise exception 'FAIL: anon cannot read public avatar, got %', got; end if;
  raise notice 'PASS: anon can read avatar (public bucket)';
end $$;
reset role;

-- ---------- cleanup ----------
-- storage.objects has a direct-delete guard trigger; these rows were
-- inserted directly (no real file behind them), so bypass it for cleanup.
set local session_replication_role = replica;
delete from storage.objects where bucket_id = 'avatars' and name like 'aaaaaaaa-0000-4000-8000-000000000001/%';
delete from storage.objects where bucket_id = 'entry-photos' and name like 'bbbbbbbb-0000-4000-8000-000000000002/%';
set local session_replication_role = default;

-- entry_clubs/wishlist_item_clubs have no ON DELETE CASCADE (matching the
-- rest of this schema's FK style), so share rows must go before the
-- entries/wishlist_items they reference — including the ones create_entry/
-- create_wishlist_item generated above with random ids, all scoped to the
-- same test cafe.
delete from public.entry_clubs where entry_id in
  (select id from public.entries where cafe_id in ('dddddddd-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000d'));
delete from public.wishlist_item_clubs where wishlist_item_id in
  (select id from public.wishlist_items where cafe_id in ('dddddddd-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000d'));
delete from public.entries where cafe_id in ('dddddddd-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000d');
delete from public.wishlist_items where cafe_id in ('dddddddd-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000d');
delete from public.cafes where id in ('dddddddd-0000-4000-8000-00000000000c','dddddddd-0000-4000-8000-00000000000d');
delete from public.club_members where club_id in
  ('cccccccc-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
delete from public.clubs where id in
  ('cccccccc-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b');
delete from public.profiles where id in
  ('aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002');
delete from auth.users where id in
  ('aaaaaaaa-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002');

commit;

select 'RLS suite completed' as status;
