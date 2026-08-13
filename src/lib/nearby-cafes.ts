import { metresBetween } from "./cafe-dedupe";

// A raw node from Overpass's [out:json] response shape — only the fields
// this file actually reads.
export type OverpassElement = {
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
};

export type NearbyCafe = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  distanceM: number;
};

function buildAddress(tags: Record<string, string>): string | null {
  const line1 = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [line1 || null, tags["addr:city"]].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join(", ") : null;
}

// Pure by design: the ranking/formatting logic is the part actually worth
// getting right, so it's split from the network call to be testable without
// mocking fetch. Filters out unnamed nodes (OSM has plenty — a pin with no
// name isn't a useful thing to tap), sorts by distance, and caps the list so
// a dense city centre doesn't produce an unscrollable wall of buttons.
export function rankNearbyCafes(
  elements: OverpassElement[],
  origin: { lat: number; lng: number },
  limit = 6,
): NearbyCafe[] {
  return elements
    .filter((e): e is OverpassElement & { tags: Record<string, string> } => Boolean(e.tags?.name))
    .map((e) => ({
      id: `osm:${e.id}`,
      name: e.tags.name,
      lat: e.lat,
      lng: e.lon,
      address: buildAddress(e.tags),
      distanceM: metresBetween(origin, { lat: e.lat, lng: e.lon }),
    }))
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)}m`;
  return `${(metres / 1000).toFixed(1)}km`;
}

// Walkable range, not "everywhere nearby" — this is a quick-pick for "I'm
// standing in the cafe I want to log", not a wider discovery tool.
const SEARCH_RADIUS_M = 600;

// Queries OSM's public Overpass endpoint directly from the browser, the same
// way handleSearch in entry-wizard.tsx already calls Nominatim client-side —
// no server action layer, since this is a read-only third-party lookup with
// nothing of ours to authorize.
//
// Best-effort: this is Option D from the earlier design discussion — a
// lighter alternative to importing/plotting the full UK cafe dataset. If
// Overpass is slow, rate-limited, or down, the caller gets an empty list and
// falls back to the existing search box and manual pin drop, which work
// fully on their own.
export async function fetchNearbyCafes(lat: number, lng: number): Promise<NearbyCafe[]> {
  const query = `[out:json][timeout:10];node["amenity"="cafe"](around:${SEARCH_RADIUS_M},${lat},${lng});out body;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: new URLSearchParams({ data: query }),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { elements?: OverpassElement[] };
    return rankNearbyCafes(json.elements ?? [], { lat, lng });
  } catch {
    return [];
  }
}
