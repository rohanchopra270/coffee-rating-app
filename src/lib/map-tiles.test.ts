import { describe, expect, it } from "vitest";
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from "./map-tiles";

// The failure these guard against is not a crash — it's a map that still
// renders, tile by tile, with "API key required" written across every one.
describe("basemap tiles", () => {
  it("needs no API key, token or account", () => {
    expect(TILE_URL).not.toMatch(/api[_-]?key|access[_-]?token|apikey|\{key\}/i);
  });

  it("is not pointed at CARTO, which serves unauthenticated traffic an error tile", () => {
    expect(TILE_URL).not.toContain("cartocdn");
    expect(TILE_ATTRIBUTION).not.toContain("carto");
  });

  it("carries no {s} subdomain placeholder — OSM retired a/b/c", () => {
    // Leaflet would otherwise expand this to hostnames that no longer
    // resolve, using its default 'abc' subdomains.
    expect(TILE_URL).not.toContain("{s}");
  });

  it("carries no {r} retina suffix — OSM serves no @2x tiles", () => {
    // A {r} resolving to "@2x" 404s every tile on a high-DPI screen, which is
    // every phone this app runs on.
    expect(TILE_URL).not.toContain("{r}");
  });

  it("is a well-formed https z/x/y template", () => {
    expect(TILE_URL).toMatch(/^https:\/\//);
    expect(TILE_URL).toContain("{z}");
    expect(TILE_URL).toContain("{x}");
    expect(TILE_URL).toContain("{y}");
  });

  it("attributes OpenStreetMap, which the licence and the tile policy both require", () => {
    expect(TILE_ATTRIBUTION).toContain("OpenStreetMap");
    expect(TILE_ATTRIBUTION).toContain("openstreetmap.org/copyright");
  });

  it("stops at the zoom OSM actually renders to", () => {
    expect(TILE_MAX_ZOOM).toBe(19);
  });
});
