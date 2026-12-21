# Coffee Connoisseur

rate it, date it, snap it, map it — a shared, map-based coffee & pastry journal for friend groups.

See [`docs/coffee-connoisseur-spec.html`](docs/coffee-connoisseur-spec.html) for the full build spec and
[`docs/coffee-connoisseur-build-guide.html`](docs/coffee-connoisseur-build-guide.html) for how to build and deploy it.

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

Project: `coffee-grindr` in the Supabase dashboard, from before the rename (region `eu-west-2`). Migrations live in `supabase/migrations/` and were
applied directly to the project:

- `20260807163900_schema_and_rls.sql` — `clubs`, `club_members`, `cafes`, `entries`,
  `wishlist_items`, `profiles`, and their RLS policies
- `20260807164000_entry_photos_storage.sql` — the `entry-photos` storage bucket and its policies

RLS follows the spec's core rule: a user may read or write a row if they're a member of the club
it belongs to. A few write policies (on `clubs` and `club_members`) aren't spelled out in the
spec's `#rls` section — see the comments in the migration for what was inferred and why.

The membership check goes through the `is_club_member()` / `is_club_owner()` `SECURITY DEFINER`
helpers rather than an inline subquery. The spec's `#rls` pseudo-code is correct as prose but
cannot be implemented literally: a policy on `club_members` that itself selects from
`club_members` recurses forever (Postgres `42P17`), which took down every page in the app. See
`20260807200000_fix_rls_infinite_recursion.sql`.

## Tests

Three layers, each covering something the others structurally cannot:

```bash
npm test          # vitest — pure logic (rating ramp, dial geometry, avatars, timestamps)
npm run test:e2e  # playwright — the app in real Chromium
```

`npm run test:e2e` boots the dev server itself, so no separate step is needed. Two environment
gotchas are baked into `playwright.config.ts` and worth knowing before you change it:

- The base URL must be **`localhost`**, not `127.0.0.1`. Next's dev server treats them as
  different origins and answers `403` to asset requests carrying an unexpected `Origin`. That
  fails silently — the HTML renders, some JS chunks don't, and hydration never completes.
- Where Chromium is preinstalled (some sandboxes), the config points at that binary instead of
  downloading a second copy that may not match the installed `@playwright/test`.

Browser tests drive components through `/dev-harness`, a fixture-only route that renders the real
client components with no backend. It is double-gated out of production: the middleware refuses it
and the page itself calls `notFound()`. Note that App Router excludes folders whose names start
with `_` from routing entirely, so it can't be named `__harness`.

What this does **not** cover: authenticated pages end to end. Those need a live Supabase, so query
correctness is covered by the RLS suite below instead of through the browser.

### Verifying RLS

`supabase/tests/rls.sql` seeds two users in two clubs and asserts the isolation boundary —
cross-club reads blocked, cross-club writes blocked, author forgery blocked, invite-code joining
and owner-only code rotation working — then deletes everything it created. Run it after any
change to policies or the club RPCs. This suite is the only thing that checks the privacy model:
a policy that silently over-shares still compiles, lints, and builds clean.

### Types

`src/lib/database.types.ts` is generated from the live schema and the Supabase clients are
parameterised with it, so query shapes are checked at compile time. Regenerate after any
migration:

```bash
npx supabase gen types typescript --project-id ktfmvtkrbozjnlwjqufv > src/lib/database.types.ts
```

Avoid `as unknown as` on query results — it silences exactly the errors these types exist to
catch. (A hand-written cast was hiding an invalid `profiles` embed on the clubs page: PostgREST
can't join `club_members` to `profiles`, because `user_id` references `auth.users`.)

## Running in a container

```bash
docker compose --env-file .env.local up --build   # http://localhost:3000, or set WEB_PORT
```

This also works in a GitHub codespace with no extra setup: open port 3000 from the Ports tab. Sign in
with an existing account there, because sign-up emails link to `localhost`.

Supabase stays hosted; the container is only the Next.js server. The two `NEXT_PUBLIC_*` values are
compiled into the browser bundle, so changing them means rebuilding the image, not restarting it.
The build downloads the Google fonts, so it needs internet access.

Anywhere other than `localhost`, serve it over HTTPS (location and the service worker both require
it) and add the site's address to the redirect URLs in Supabase Auth, or sign-up emails won't link
back to it.

The Vercel deployment doesn't use any of this.

## Deploying

Push to GitHub and connect the repo to Vercel; see the build guide's
[deploy section](docs/coffee-connoisseur-build-guide.html#deploy) for the full flow, including adding
the app to an iPhone home screen as a PWA.
