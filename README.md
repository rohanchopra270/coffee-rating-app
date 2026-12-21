<img src="public/coffee-connoisseur-logo.svg" width="72" alt="">

# Coffee Connoisseur

**sip it, score it, snap it, map it**

A mobile-first web app for logging coffees and pastries on a shared map. Score a cup out of 10, add a
photo and tasting notes, and share it with private Coffee Clubs.

[![CI](https://github.com/rohanchopra270/coffee-rating-app/actions/workflows/ci.yml/badge.svg)](https://github.com/rohanchopra270/coffee-rating-app/actions/workflows/ci.yml)

**[Live app](https://coffee-rating-app-eight.vercel.app)** (press **Try the demo**, no account needed) ·
[Product spec](docs/coffee-connoisseur-spec.html) ·
[Database migrations](supabase/migrations)

| Find it on the map | Score it | Follow the feed |
|:---:|:---:|:---:|
| <img src="docs/images/map.jpg" width="250" alt="Map of Bristol with cafes shown as coffee beans coloured by score, one opened to show a cappuccino rated 9"> | <img src="docs/images/score.jpg" width="250" alt="Scoring a coffee 10 out of 10 on an arc-shaped dial, with a date, tasting notes and clubs to share it to"> | <img src="docs/images/feed.jpg" width="250" alt="Feed of logged coffees with photos, scores and tasting notes, alongside wishlist additions"> |

## What it does

- **Map:** every cafe is a coffee bean, coloured by its average score. Zoom in and photos orbit it.
- **Quick logging:** search, pick from cafes near you, or hold the map to drop a bean.
- **Coffee Clubs:** private groups joined by invite code. Share an entry with none, one or several.
- **Feed and filters:** by club, score, date and type.
- **Installable:** add it to a phone's home screen and it runs full screen.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Tailwind CSS 4 |
| Map | Leaflet, with OpenStreetMap tiles, Nominatim search, and Overpass and Photon for nearby cafes |
| Backend | Supabase: Postgres, Auth and Storage |
| Testing | Vitest, Playwright, and a SQL suite for the access rules |
| Delivery | GitHub Actions, Vercel, and a multi-stage Docker build |

## How it fits together

```mermaid
flowchart LR
  Phone["Phone or browser (PWA)"] --> Next["Next.js on Vercel or Docker"]
  Next -->|"signed in as the user"| DB[("Supabase Postgres + RLS")]
  Phone -->|"photo upload"| Storage["Supabase Storage + RLS"]
  Phone --> OSM["OpenStreetMap: tiles, search, nearby"]
```

Every query runs as the signed-in user, never with an admin key. Privacy is therefore enforced by the
database, and a bug in the app can't show someone a club they aren't in.

## Engineering highlights

- **Privacy lives in the database.** Postgres Row Level Security decides who can read each entry, photo
  and profile. [A SQL test suite](supabase/tests/rls.sql) signs in as two users and tries to cross the
  boundary: reading another club's entries, forging an author, rejoining without an invite.
- **A demo that can't touch real data.** Each visitor gets an anonymous account with their own sample cafes and
  coffees. The database keeps them out of real clubs, maps and storage, and clears them away after a day.
- **Changes that must succeed together do.** Saving an entry with its shares, or an owner leaving a club
  and handing it over, each runs as one database transaction.
- **One tap, one entry.** Slow navigation once let a second tap save a duplicate. Submissions now lock
  synchronously and stay locked until the next screen appears.
- **One bean per cafe.** Repeat visits are matched by distance and normalised name, so an average score
  isn't split between two pins.
- **Nearby cafes survive outages.** Free map services go down, so the lookup moves between independent ones
  within seconds and always includes cafes already saved in the app.
- **Location that doesn't keep you waiting.** The map moves on a rough position at once and corrects
  itself when the precise GPS fix arrives.

## Run it

You need a Supabase project with the [migrations](supabase/migrations) applied in order. For the demo
button, also turn on anonymous sign-ins in Supabase Auth.

```bash
cp .env.example .env.local   # add your Supabase URL and publishable key
npm install
npm run dev                  # http://localhost:3000
```

Or in Docker, including in a GitHub codespace:

```bash
docker compose --env-file .env.local up --build
```

The two `NEXT_PUBLIC_*` values are compiled into the browser bundle, so changing them means rebuilding
the image. Anywhere other than `localhost`, serve it over HTTPS (location and the service worker need
it) and add the address to the redirect URLs in Supabase Auth. In a codespace, sign in with an existing
account, because sign-up emails link to `localhost`.

## Test it

```bash
npm test            # logic: scoring colours, dial geometry, cafe matching, filters
npm run test:e2e    # the interface in Chromium, on phone and desktop sizes
```

```bash
supabase/tests/run-local.sh   # the access rules, on any local Postgres
```

That builds a throwaway database from the migrations and tries to break the privacy rules. Run it after
changing any policy: a rule that shares too much still compiles, lints and builds. All of these, plus the
Docker build, run on every pull request.

The browser tests use `/dev-harness`, a page of real components with sample data that is unavailable in
production. They don't cover signed-in pages end to end. Keep the base URL as `localhost`: Next's dev
server blocks assets requested from `127.0.0.1`.

After a migration, regenerate the types:

```bash
npx supabase gen types typescript --project-id <project-ref> > src/lib/database.types.ts
```

## How it was built

Designed and directed by [Rohan Chopra](https://github.com/rohanchopra270), who set the product, made the
design decisions and tested it on real phones. The code was written with Claude Code, working from the
[product spec](docs/coffee-connoisseur-spec.html) and reviewed through pull requests.
