import { metresBetween, normalizeCafeName } from "./cafe-dedupe";

// A raw element from Overpass's [out:json] response shape — only the fields
// this file actually reads.
//
// `lat`/`lon` are only present on nodes. Ways and relations carry their
// position under `center`, and only when the query asks for `out center`
// (see buildOverpassQuery) — which is exactly why the first version of this
// found almost nothing in a real city: it queried `node` alone, and most
// city-centre cafes are mapped as a building way, not a point.
export type OverpassElement = {
  type?: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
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

// "The lookup failed" and "the lookup worked, there's nothing here" are
// different facts and the UI says different things about them, so they can't
// both collapse to an empty array — which is what the previous version did,
// making a rate-limited Overpass indistinguishable from a street with no
// cafes on it.
export type NearbyResult = { ok: true; cafes: NearbyCafe[] } | { ok: false };

function buildAddress(tags: Record<string, string>): string | null {
  const line1 = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [line1 || null, tags["addr:city"]].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join(", ") : null;
}

function coordsOf(e: OverpassElement): { lat: number; lng: number } | null {
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return { lat, lng };
}

// The same venue is often mapped twice — once as a POI node, once as the
// building way around it. Querying nodes *and* ways is what makes the
// feature work at all, so this is the cost of that fix rather than an
// unrelated nicety: without it a busy street shows every cafe twice.
const DEDUPE_RADIUS_M = 60;

// Pure by design: the ranking/formatting logic is the part actually worth
// getting right, so it's split from the network call to be testable without
// mocking fetch. Filters out unnamed elements (OSM has plenty — a pin with
// no name isn't a useful thing to tap), sorts by distance, merges the
// node/way duplicates of one venue, and caps the list so a dense city centre
// doesn't produce an unscrollable wall of buttons.
export function rankNearbyCafes(
  elements: OverpassElement[],
  origin: { lat: number; lng: number },
  limit = 8,
): NearbyCafe[] {
  const ranked = elements
    .flatMap((e) => {
      const name = e.tags?.name;
      const coords = coordsOf(e);
      if (!name || !coords) return [];
      return [
        {
          id: `osm:${e.type ?? "node"}/${e.id}`,
          name,
          lat: coords.lat,
          lng: coords.lng,
          address: buildAddress(e.tags as Record<string, string>),
          distanceM: metresBetween(origin, coords),
        },
      ];
    })
    .sort((a, b) => a.distanceM - b.distanceM);

  // Greedy over the distance-sorted list, so the copy that survives is
  // always the nearer of the pair.
  const deduped: NearbyCafe[] = [];
  for (const cafe of ranked) {
    const isDuplicate = deduped.some(
      (kept) =>
        normalizeCafeName(kept.name) === normalizeCafeName(cafe.name) &&
        metresBetween(kept, cafe) <= DEDUPE_RADIUS_M,
    );
    if (!isDuplicate) deduped.push(cafe);
    if (deduped.length === limit) break;
  }
  return deduped;
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)}m`;
  return `${(metres / 1000).toFixed(1)}km`;
}

// Walkable range, not "everywhere nearby" — this is a quick-pick for "I'm
// standing in the cafe I want to log", not a wider discovery tool.
export const SEARCH_RADIUS_M = 800;

const MAX_ELEMENTS = 60;

// `nwr` = node/way/relation, and `out center` is what gives the non-node
// results a position at all. The tag list is deliberately wider than
// `amenity=cafe`: independent coffee shops are frequently tagged
// `shop=coffee`, and chains that also serve food often end up
// `cuisine=coffee_shop` under a different amenity.
export function buildOverpassQuery(lat: number, lng: number, radiusM: number): string {
  const around = `(around:${radiusM},${lat},${lng})`;
  return [
    "[out:json][timeout:20];",
    "(",
    `nwr["amenity"="cafe"]${around};`,
    `nwr["shop"="coffee"]${around};`,
    `nwr["cuisine"="coffee_shop"]${around};`,
    ");",
    `out center ${MAX_ELEMENTS};`,
  ].join("");
}

// Public Overpass instances rate-limit aggressively and go down for
// maintenance independently of each other, which is the other half of why
// this felt broken in a busy city — one 429 from the main endpoint was the
// whole feature. Tried in order, first success wins.
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

// Per-endpoint ceiling. The `[timeout:20]` inside the query governs how long
// Overpass will spend running it; this governs how long we wait for the
// socket, which is a different failure and previously had no bound at all —
// a hung connection left the spinner up forever with no way back.
const REQUEST_TIMEOUT_MS = 12_000;

// Queries OSM's public Overpass endpoints directly from the browser, the
// same way handleSearch in entry-wizard.tsx already calls Nominatim
// client-side — no server action layer, since this is a read-only
// third-party lookup with nothing of ours to authorize.
//
// Still best-effort: if every mirror fails the caller gets { ok: false } and
// shows a retry, falling back to the search box and manual pin drop, which
// work fully on their own.
export async function fetchNearbyCafes(
  lat: number,
  lng: number,
  radiusM: number = SEARCH_RADIUS_M,
): Promise<NearbyResult> {
  const query = buildOverpassQuery(lat, lng, radiusM);

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: OverpassElement[] };
      return { ok: true, cafes: rankNearbyCafes(json.elements ?? [], { lat, lng }) };
    } catch {
      // Timeout, abort, network or parse failure — fall through to the next
      // mirror rather than giving up on the first one.
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false };
}
