// One definition of the basemap, shared by the Map and the entry wizard's pin
// picker. They previously carried their own copies of the URL and the
// attribution string, which is how a tile provider change became a two-file
// fix with one of them easy to miss.
//
// Keyless by requirement, not by accident. The app was on CARTO's
// basemaps.cartocdn.com, which serves unauthenticated traffic an
// "API key required" tile — so the map still drew, but every tile was that
// message instead of a street. Nothing in the app had changed; the provider's
// terms had. OpenStreetMap's own tile server needs no key and no account.
//
// Two shape changes came with the swap, both of which silently break tiles if
// carried over from the CARTO URL:
//   - No {s} subdomain placeholder. OSM retired the a/b/c subdomains; the
//     single host is canonical and Leaflet's default 'abc' subdomains would
//     point at hostnames that no longer exist.
//   - No {r} retina suffix. OSM serves no @2x tiles, so a {r} that resolved
//     to "@2x" would 404 every tile on a high-DPI phone — which is every
//     phone this app is used on.
//
// OSM's tile usage policy (https://operations.osmfoundation.org/policies/tiles/)
// permits a low-traffic app like this one. If the map ever outgrows that, the
// replacement is a keyed provider, and this is the only file that changes.
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

// Required by the policy above, and by ODbL regardless of provider.
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// OSM renders to z19; asking for z20 returns blank tiles rather than an error,
// which reads as the map breaking when you pinch in too far.
export const TILE_MAX_ZOOM = 19;
