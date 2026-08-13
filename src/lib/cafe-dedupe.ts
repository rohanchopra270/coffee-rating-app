export type CafePoint = { id: string; name: string; lat: number; lng: number };

// Distance in metres, equirectangular approximation. Exact enough well below
// a kilometre, which is the only range this is ever asked about.
export function metresBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const meanLat = toRad((a.lat + b.lat) / 2);
  const x = toRad(b.lng - a.lng) * Math.cos(meanLat);
  const y = toRad(b.lat - a.lat);
  return Math.sqrt(x * x + y * y) * R;
}

// "Café Kino" and "cafe  kino" are the same place to a person. Diacritics are
// stripped because the same venue comes back from search with and without
// them depending on the source.
export function normalizeCafeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Same-name matches merge within this radius; a venue's pin can differ by a
// few metres between search providers without being a different place.
const SAME_NAME_RADIUS_M = 35;
// Identical coordinates mean the same underlying search result was picked
// twice, which is the same place whatever it's been renamed to.
const SAME_POINT_RADIUS_M = 2;

// Find an existing cafe that is really the same place as `target`.
//
// Without this, logging a second coffee at somewhere already on the map
// inserts a second cafe row at identical coordinates. Two beans then render
// exactly on top of each other, so the newer one is invisible and the cafe's
// average is split across two pins — which looks like the second rating
// simply not saving.
export function findDuplicateCafe(
  existing: CafePoint[],
  target: { name: string; lat: number; lng: number },
): CafePoint | null {
  const targetName = normalizeCafeName(target.name);

  const candidates = existing
    .map((cafe) => ({ cafe, distance: metresBetween(cafe, target) }))
    .filter(
      ({ cafe, distance }) =>
        distance <= SAME_POINT_RADIUS_M ||
        (distance <= SAME_NAME_RADIUS_M && normalizeCafeName(cafe.name) === targetName),
    )
    .sort((a, b) => a.distance - b.distance);

  return candidates[0]?.cafe ?? null;
}
