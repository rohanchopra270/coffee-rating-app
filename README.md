# Coffee Grindr

rate it, date it, snap it, map it — a shared, map-based coffee & pastry journal for friend groups.

See [`docs/coffee-grindr-spec.html`](docs/coffee-grindr-spec.html) for the full build spec and
[`docs/coffee-grindr-build-guide.html`](docs/coffee-grindr-build-guide.html) for how to build and deploy it.

## Status

Foundation only — Supabase schema/RLS and the Next.js PWA scaffold are in place. No screens have
been built yet; they'll be built section-by-section against the spec (see the build guide's
"Building modularly with Claude" section).

## Stack

- **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS), configured as an installable PWA
  (manifest, service worker, icons)
- **Backend:** Supabase (Postgres + Auth + Storage), schema and RLS policies in
  [`supabase/migrations`](supabase/migrations)

## Local development

```bash
npm install
cp .env.example .env.local   # fill in your Supabase project URL + publishable key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The service worker only registers in production builds (`npm run build && npm run start`), so it
won't interfere with local dev hot reload.

## Supabase

Project: `coffee-grindr` (region `eu-west-2`). Migrations live in `supabase/migrations/` and were
applied directly to the project:

- `20260807163900_schema_and_rls.sql` — `clubs`, `club_members`, `cafes`, `entries`,
  `wishlist_items`, `profiles`, and their RLS policies
- `20260807164000_entry_photos_storage.sql` — the `entry-photos` storage bucket and its policies

RLS follows the spec's core rule: a user may read or write a row if they're a member of the club
it belongs to. A few write policies (on `clubs` and `club_members`) aren't spelled out in the
spec's `#rls` section — see the comments in the migration for what was inferred and why.

## Deploying

Push to GitHub and connect the repo to Vercel; see the build guide's
[deploy section](docs/coffee-grindr-build-guide.html#deploy) for the full flow, including adding
the app to an iPhone home screen as a PWA.
