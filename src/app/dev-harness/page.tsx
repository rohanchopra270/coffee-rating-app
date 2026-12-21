import { notFound } from "next/navigation";
import { DeleteClubButton, LeaveClubButton, RenameClubForm } from "../clubs/club-settings";
import { EntryFeedItem, WishlistFeedItem } from "../feed/feed-item";
import WelcomePage from "../welcome/page";
import {
  AvatarHarness,
  ChipHarness,
  ClubFilterHarness,
  DialHarness,
  EditEntryHarness,
  FilterHarness,
  GrindingInlineHarness,
  GrindingLoaderHarness,
  NearbyHarness,
  PeriodHarness,
  ShareTargetHarness,
  SubmitOnceHarness,
} from "./harness-client";
import { MapHarness } from "./map-harness";

// Test-only route: mounts the real client components in isolation so the
// browser-facing layer (pointer handling, SVG maths, Leaflet mounting,
// hydration) can be driven by Playwright without a backend. Renders fixture
// data only and 404s in production via the guard below.
//
// Note the folder name: App Router treats a leading underscore as a private
// folder and excludes it from routing entirely, so this cannot be called
// `__harness`.
export const dynamic = "force-dynamic";

const ENTRY = {
  id: "e1",
  // Shared to two clubs at once, exercising the multi-club badge row.
  clubs: [
    { id: "club-a", name: "Club A" },
    { id: "club-b", name: "Club B" },
  ],
  entryType: "coffee" as const,
  itemName: "Flat white",
  rating: 9,
  comment: "Nutty, balanced, very good crema.",
  photoUrl: null,
  loggedDate: "2026-08-01",
  createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  authorId: "aaaaaaaa-0000-4000-8000-000000000001",
  authorName: "Rohan Chopra",
  authorAvatarUrl: null,
  cafe: { id: "cafe-high", name: "High Rated Cafe", lat: 51.4545, lng: -2.5879 },
};

const WISH = {
  id: "w1",
  // Personal-only (My Map, not shared to any club) — exercises that badge.
  clubs: [],
  note: "recommended by Sam",
  createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  authorId: "bbbbbbbb-0000-4000-8000-000000000002",
  authorName: "Sam",
  authorAvatarUrl: null,
  cafe: { id: "cafe-wish", name: "Wishlist Cafe", lat: 51.4585, lng: -2.5859 },
};

export default function HarnessPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="flex flex-col gap-8 p-6">
      <h1>Component harness</h1>
      <DialHarness />
      <ChipHarness />
      <ClubFilterHarness />
      <EditEntryHarness />
      <FilterHarness />
      <PeriodHarness />
      <ShareTargetHarness />
      <AvatarHarness />
      <NearbyHarness />
      <GrindingLoaderHarness />
      <GrindingInlineHarness />
      <SubmitOnceHarness />
      <section data-testid="feed-section">
        <h2>Feed items</h2>
        <ul>
          <EntryFeedItem entry={ENTRY} />
          <WishlistFeedItem item={WISH} />
        </ul>
      </section>
      {/* Real components, not fixture-rendered markup: exercises the
          edit/delete toggle interactions (owner-only club settings) without
          ever submitting the underlying server actions, which need a real
          session this harness doesn't have. */}
      <section data-testid="club-settings-section" className="flex flex-col gap-4">
        <h2>Club settings</h2>
        <RenameClubForm clubId="club-a" name="Bristol Coffee Crew" />
        <LeaveClubButton clubId="club-a" name="Bristol Coffee Crew" successor="Sam" />
        <DeleteClubButton clubId="club-a" name="Bristol Coffee Crew" />
      </section>
      <MapHarness />
      {/* Real page, not fixture-fed like the others: WelcomePage takes no
          props and does no data fetching itself (all its gating lives in
          middleware, not the component), so it renders here exactly as it
          would post-onboarding or after a sign-in. Needs a real height, same
          reason MapHarness does — its root is flex-1. */}
      <section data-testid="welcome-section" style={{ height: 900, display: "flex", flexDirection: "column" }}>
        <WelcomePage />
      </section>
    </main>
  );
}
