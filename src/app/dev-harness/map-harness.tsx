"use client";

import dynamic from "next/dynamic";
import type { CafeBean } from "../map/types";

// Same client-only dynamic import the real Map page uses, so this exercises
// the actual SSR guard rather than a simplified stand-in.
const MapView = dynamic(() => import("../map/map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => <div data-testid="map-loading">Loading map…</div>,
});

const BEANS: CafeBean[] = [
  {
    cafeId: "cafe-high",
    name: "High Rated Cafe",
    lat: 51.5074,
    lng: -0.1278,
    avgRating: 9,
    entries: [
      {
        id: "e1",
        clubId: "club-a",
        entryType: "coffee",
        itemName: "Flat white",
        rating: 9,
        comment: "Excellent",
        photoUrl: null,
        loggedDate: "2026-08-01",
        authorName: "Rohan",
      },
    ],
    wishlist: [],
  },
  {
    cafeId: "cafe-low",
    name: "Low Rated Cafe",
    lat: 51.5220,
    lng: -0.1650,
    avgRating: 2,
    entries: [
      {
        id: "e2",
        clubId: "club-a",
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
    lat: 51.4930,
    lng: -0.0900,
    avgRating: null,
    entries: [],
    wishlist: [{ id: "w1", clubId: "club-a", note: "recommended by Sam", authorName: "Sam" }],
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
