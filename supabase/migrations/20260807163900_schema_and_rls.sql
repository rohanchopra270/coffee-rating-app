-- Coffee Connoisseur — core schema + RLS
-- Source: docs/coffee-connoisseur-spec.html #schema and #rls

create extension if not exists "pgcrypto";

-- ========== Tables ==========

-- Coffee Clubs: private groups of users
create table public.clubs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  created_by    uuid references auth.users(id),
  invite_code   text unique,
  created_at    timestamptz not null default now()
);

create table public.club_members (
  club_id       uuid not null references public.clubs(id),
  user_id       uuid not null references auth.users(id),
  role          text not null check (role in ('owner','member')),
  joined_at     timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- Cafes: global reference data, not club-scoped
create table public.cafes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  lat           double precision not null,
  lng           double precision not null,
  address       text,
  source        text check (source in ('search','manual')),
  created_by    uuid references auth.users(id),
  created_at    timestamptz not null default now()
);

-- Entries: coffee or pastry, always club-scoped
create table public.entries (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid references public.cafes(id),
  user_id       uuid references auth.users(id),
  club_id       uuid references public.clubs(id),
  entry_type    text check (entry_type in ('coffee','pastry')),
  item_name     text not null,
  rating        integer check (rating between 1 and 10),
  comment       text,
  photo_url     text,
  logged_date   date not null default current_date,
  created_at    timestamptz not null default now()
);

-- Wishlist: cafes a club wants to try, no rating/date
create table public.wishlist_items (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid references public.cafes(id),
  user_id       uuid references auth.users(id),
  club_id       uuid references public.clubs(id),
  note          text,
  created_at    timestamptz not null default now()
);

-- Profiles: personalization layer on top of auth.users
create table public.profiles (
  id            uuid primary key references auth.users(id),
  display_name  text not null,
  avatar_url    text,
  home_city     text,
  bio           text,
  go_to_order   text,
  created_at    timestamptz not null default now()
);

-- Indexes to support the RLS membership lookups and common filtered queries
create index club_members_user_id_idx on public.club_members(user_id);
create index entries_club_id_idx on public.entries(club_id);
create index entries_cafe_id_idx on public.entries(cafe_id);
create index entries_user_id_idx on public.entries(user_id);
create index wishlist_items_club_id_idx on public.wishlist_items(club_id);
create index wishlist_items_cafe_id_idx on public.wishlist_items(cafe_id);
create index wishlist_items_user_id_idx on public.wishlist_items(user_id);

-- ========== Row Level Security ==========
-- Core rule (spec #rls): a user may read or write a row if they're a
-- member of the club it belongs to.

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.cafes enable row level security;
alter table public.entries enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.profiles enable row level security;

-- club_members: a user can see other members of clubs they belong to
create policy "club_members_select_fellow_members"
  on public.club_members for select
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = club_members.club_id
        and m.user_id = auth.uid()
    )
  );

-- club_members write policies aren't specified in the spec's #rls section;
-- these are the minimum needed so club creation/joining/leaving are possible
-- at all once RLS is on. A user may only ever act on their own membership row.
create policy "club_members_insert_self"
  on public.club_members for insert
  with check (user_id = auth.uid());

create policy "club_members_delete_self"
  on public.club_members for delete
  using (user_id = auth.uid());

-- clubs itself has no #rls entry in the spec either. Readable by members
-- only (clubs are private groups), any authenticated user may create one,
-- and only owners may update it (e.g. regenerate the invite code).
create policy "clubs_select_members"
  on public.clubs for select
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = clubs.id
        and m.user_id = auth.uid()
    )
  );

create policy "clubs_insert_authenticated"
  on public.clubs for insert
  with check (auth.role() = 'authenticated');

create policy "clubs_update_owner"
  on public.clubs for update
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = clubs.id
        and m.user_id = auth.uid()
        and m.role = 'owner'
    )
  );

-- entries: readable by any member of the entry's club
create policy "entries_select_club_members"
  on public.entries for select
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = entries.club_id
        and m.user_id = auth.uid()
    )
  );

-- writable only by the entry's own author
create policy "entries_insert_own"
  on public.entries for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = entries.club_id and m.user_id = auth.uid()
    )
  );

create policy "entries_update_own"
  on public.entries for update
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = entries.club_id and m.user_id = auth.uid()
    )
  );

create policy "entries_delete_own"
  on public.entries for delete
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = entries.club_id and m.user_id = auth.uid()
    )
  );

-- wishlist_items: same pattern as entries
create policy "wishlist_items_select_club_members"
  on public.wishlist_items for select
  using (
    exists (
      select 1 from public.club_members m
      where m.club_id = wishlist_items.club_id
        and m.user_id = auth.uid()
    )
  );

create policy "wishlist_items_insert_own"
  on public.wishlist_items for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = wishlist_items.club_id and m.user_id = auth.uid()
    )
  );

create policy "wishlist_items_update_own"
  on public.wishlist_items for update
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = wishlist_items.club_id and m.user_id = auth.uid()
    )
  );

create policy "wishlist_items_delete_own"
  on public.wishlist_items for delete
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.club_members m
      where m.club_id = wishlist_items.club_id and m.user_id = auth.uid()
    )
  );

-- cafes: globally readable by any authenticated user
create policy "cafes_select_authenticated"
  on public.cafes for select
  using (auth.role() = 'authenticated');

-- insert: any authenticated user (covers manual pin-drop and search-confirm)
create policy "cafes_insert_authenticated"
  on public.cafes for insert
  with check (auth.role() = 'authenticated');

-- update (rename): open decision in the spec; defaults to the spec's stated
-- current behavior (any authenticated user) until that decision is made
create policy "cafes_update_authenticated"
  on public.cafes for update
  using (auth.role() = 'authenticated');

-- profiles: globally readable (needed for attribution on shared entries/pins)
create policy "profiles_select_authenticated"
  on public.profiles for select
  using (auth.role() = 'authenticated');

-- writable only by the profile's own owner
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid());
