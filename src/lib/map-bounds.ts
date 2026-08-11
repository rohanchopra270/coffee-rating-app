export type LatLng = { lat: number; lng: number };

// South-west and north-east corners, the shape Leaflet's fitBounds takes.
export type Bounds = [[number, number], [number, number]];

// The map's viewport should be decided by the data on it, not by a guessed
// city. Getting this wrong is invisible rather than loud: London and Bristol
// differ by ~170km of longitude but only ~0.04 of latitude, so a map that
// falls back to the wrong one still renders a plausible street map with
// every bean off-screen, which reads as "my entries disappeared".
export function beansBounds(points: LatLng[]): Bounds | null {
  const usable = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (usable.length === 0) return null;

  let south = usable[0].lat;
  let north = usable[0].lat;
  let west = usable[0].lng;
  let east = usable[0].lng;

  for (const p of usable) {
    if (p.lat < south) south = p.lat;
    if (p.lat > north) north = p.lat;
    if (p.lng < west) west = p.lng;
    if (p.lng > east) east = p.lng;
  }

  return [
    [south, west],
    [north, east],
  ];
}

// A stable identity for a set of beans, so the map re-frames when the
// filter changes which beans are shown but not on every unrelated re-render
// (which would fight the user every time they panned).
export function beansKey(ids: string[]): string {
  return [...ids].sort().join(",");
}
