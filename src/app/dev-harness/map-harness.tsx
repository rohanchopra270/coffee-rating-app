"use client";

import dynamic from "next/dynamic";
import type { CafeBean } from "../map/types";

// Same client-only dynamic import the real Map page uses, so this exercises
// the actual SSR guard rather than a simplified stand-in.
const MapView = dynamic(() => import("../map/map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => <div data-testid="map-loading">Loading map…</div>,
});

// 1x1 transparent PNG — enough for <img> to actually render something.
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

// Deliberately Bristol, not London. These fixtures used to sit on the exact
// coordinates of MapView's DEFAULT_CENTER, so the map framed them correctly
// even when the viewport logic was ignoring the beans entirely — the tests
// passed while real users in Bristol saw an empty London map. Fixture data
// that coincides with a fallback can only ever hide a bug.
const BEANS: CafeBean[] = [
  {
    // 4 photo entries pre-sorted by rating desc, matching how the real Map
    // page hands data to MapView — enough to exercise "up to 3 orbit,
    // 4th collapses to +N" and the coffee/pastry type badge on each.
    cafeId: "cafe-high",
    name: "High Rated Cafe",
    lat: 51.4641,
    lng: -2.5894,
    avgRating: 9,
    entries: [
      {
        id: "e1",
        clubs: [{ id: "club-a", name: "Club A" }],
        entryType: "coffee",
        itemName: "Flat white",
        rating: 9,
        comment: "Excellent",
        photoUrl: PHOTO,
        loggedDate: "2026-08-01",
        authorName: "Rohan",
      },
      {
        id: "e1b",
        clubs: [{ id: "club-a", name: "Club A" }],
        entryType: "pastry",
        itemName: "Croissant",
        rating: 8,
        comment: null,
        photoUrl: PHOTO,
        loggedDate: "2026-08-02",
        authorName: "Sam",
      },
      {
        id: "e1c",
        clubs: [{ id: "club-a", name: "Club A" }],
        entryType: "coffee",
        itemName: "Cortado",
        rating: 7,
        comment: null,
        photoUrl: PHOTO,
        loggedDate: "2026-08-03",
        authorName: "Rohan",
      },
      {
        id: "e1d",
        clubs: [{ id: "club-a", name: "Club A" }],
        entryType: "pastry",
        itemName: "Almond croissant",
        rating: 6,
        comment: null,
        photoUrl: PHOTO,
        loggedDate: "2026-08-04",
        authorName: "Sam",
      },
    ],
    wishlist: [],
  },
  {
    cafeId: "cafe-low",
    name: "Low Rated Cafe",
    lat: 51.4780,
    lng: -2.6200,
    avgRating: 2,
    entries: [
      {
        id: "e2",
        clubs: [{ id: "club-a", name: "Club A" }],
        entryType: "pastry",
        itemName: "Croissant",
        rating: 2,
        comment: null,
        photoUrl: null,
        loggedDate: "2026-08-02",
        authorName: "Sam",
      },
    ],
    wishlist: [],
  },
  {
    cafeId: "cafe-wish",
    name: "Wishlist Cafe",
    lat: 51.4500,
    lng: -2.5600,
    avgRating: null,
    entries: [],
    wishlist: [{ id: "w1", clubs: [{ id: "club-a", name: "Club A" }], note: "recommended by Sam", authorName: "Sam" }],
  },
];

export function MapHarness() {
  return (
    // MapView's root is `flex-1`, so it needs a flex-column parent with a
    // real height — same as the Map page wraps it in. Without that Leaflet
    // mounts into a zero-height box and renders nothing visible.
    <section
      data-testid="map-section"
      style={{ height: 400, display: "flex", flexDirection: "column" }}
    >
      <MapView
        beans={BEANS}
        clubs={[
          { id: "club-a", name: "Club A" },
          { id: "club-b", name: "Club B" },
        ]}
        homeCity={null}
        filters={{ club: "all", minRating: 1, maxRating: 10, type: "all", period: { kind: "all" } }}
        justSaved={false}
      />
    </section>
  );
}
