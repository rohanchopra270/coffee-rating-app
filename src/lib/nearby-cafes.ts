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
  /** Set when the cafe is already in our own database. */
  savedId?: string;
  createdBy?: string | null;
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
  return dedupe(ranked).slice(0, limit);
}

function dedupe(cafes: NearbyCafe[]): NearbyCafe[] {
  const kept: NearbyCafe[] = [];
  for (const cafe of cafes) {
    const isDuplicate = kept.some(
      (k) =>
        normalizeCafeName(k.name) === normalizeCafeName(cafe.name) &&
        metresBetween(k, cafe) <= DEDUPE_RADIUS_M,
    );
    if (!isDuplicate) kept.push(cafe);
  }
  return kept;
}

export type SavedCafe = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  createdBy?: string | null;
};

/** Saved cafes come first when deduping, so picking one reuses its record. */
export function mergeNearby(
  saved: SavedCafe[],
  found: NearbyCafe[],
  origin: { lat: number; lng: number },
  limit = 8,
): NearbyCafe[] {
  const ours = saved
    .map((c) => ({ ...c, id: `saved:${c.id}`, savedId: c.id, distanceM: metresBetween(origin, c) }))
    .filter((c) => c.distanceM <= SEARCH_RADIUS_M);
  return dedupe([...ours, ...found])
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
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

type Origin = { lat: number; lng: number };
export type NearbySource = (origin: Origin, radiusM: number, signal: AbortSignal) => Promise<NearbyCafe[]>;

function overpass(endpoint: string): NearbySource {
  return async (origin, radiusM, signal) => {
    const res = await fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams({ data: buildOverpassQuery(origin.lat, origin.lng, radiusM) }),
      signal,
    });
    if (!res.ok) throw new Error(`Overpass answered ${res.status}`);
    const json = (await res.json()) as { elements?: OverpassElement[]; remark?: string };
    // Overpass reports a failed query inside a normal 200 response, with no
    // results. Taken at face value that reads as "no cafes near you".
    if (json.remark?.includes("error")) throw new Error(json.remark);
    return rankNearbyCafes(json.elements ?? [], origin);
  };
}

export type PhotonFeature = {
  geometry: { coordinates: [number, number] }; // lng, lat
  properties: Record<string, string | number | undefined>;
};

const PHOTON_TYPES: Record<string, OverpassElement["type"]> = { N: "node", W: "way", R: "relation" };

/** Reshapes Photon's answer so both services share one ranking path. */
export function photonToElements(features: PhotonFeature[]): OverpassElement[] {
  return features.map(({ geometry, properties: p }) => {
    const tags: Record<string, string> = {};
    for (const [tag, value] of [
      ["name", p.name],
      ["addr:housenumber", p.housenumber],
      ["addr:street", p.street],
      ["addr:city", p.city],
    ] as const) {
      if (value !== undefined) tags[tag] = String(value);
    }
    return {
      type: PHOTON_TYPES[String(p.osm_type)],
      id: Number(p.osm_id),
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
      tags,
    };
  });
}

const photon: NearbySource = async (origin, radiusM, signal) => {
  const params = new URLSearchParams({
    lat: String(origin.lat),
    lon: String(origin.lng),
    radius: String(radiusM / 1000),
    limit: "30",
    osm_tag: "amenity:cafe",
  });
  const res = await fetch(`https://photon.komoot.io/reverse?${params}`, { signal });
  if (!res.ok) throw new Error(`Photon answered ${res.status}`);
  const json = (await res.json()) as { features?: PhotonFeature[] };
  return rankNearbyCafes(photonToElements(json.features ?? []), origin);
};

// Free public services over the same OpenStreetMap data, each run separately
// so they don't fail together. overpass.kumi.systems used to be listed too,
// but it is the old name of private.coffee: when that went down, two of three
// "mirrors" went with it.
//
// overpass-api.de is last because it is the most overloaded and asks apps to
// use other servers where they can. Photon knows only amenity=cafe, so it
// comes after the richer Overpass query.
const SOURCES: NearbySource[] = [
  overpass("https://overpass.private.coffee/api/interpreter"),
  photon,
  overpass("https://overpass-api.de/api/interpreter"),
];

const NEXT_SOURCE_AFTER_MS = 3_000;
const GIVE_UP_AFTER_MS = 15_000;

// Asks one service at a time, but moves on as soon as one fails or has gone
// quiet for a few seconds, and takes the first answer with cafes in it. A slow
// one stays in the running. An empty answer is only believed once nobody else
// has a better one.
export async function fetchNearbyCafes(
  lat: number,
  lng: number,
  radiusM: number = SEARCH_RADIUS_M,
  { sources = SOURCES, nextAfterMs = NEXT_SOURCE_AFTER_MS, giveUpAfterMs = GIVE_UP_AFTER_MS } = {},
): Promise<NearbyResult> {
  const controller = new AbortController();
  const timers: ReturnType<typeof setTimeout>[] = [];

  const result = await new Promise<NearbyResult>((resolve) => {
    let started = 0;
    let finished = 0;
    let answered = false;
    const noCafes = () => resolve(answered ? { ok: true, cafes: [] } : { ok: false });

    const startNext = () => {
      if (started === sources.length || controller.signal.aborted) return;
      const source = sources[started++];
      const mine = started;
      let settled = false;
      // Only the newest request hands over, so one slow service can't start
      // two others.
      const handOver = () => {
        if (started === mine) startNext();
      };

      source({ lat, lng }, radiusM, controller.signal)
        .then((cafes) => {
          answered = true;
          if (cafes.length > 0) resolve({ ok: true, cafes });
        })
        .catch(() => {})
        .finally(() => {
          settled = true;
          finished += 1;
          if (finished === sources.length) noCafes();
          else handOver();
        });
      timers.push(setTimeout(() => !settled && handOver(), nextAfterMs));
    };

    timers.push(setTimeout(noCafes, giveUpAfterMs));
    startNext();
  });

  timers.forEach(clearTimeout);
  controller.abort();
  return result;
}
