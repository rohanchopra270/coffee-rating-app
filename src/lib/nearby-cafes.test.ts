import { describe, expect, it } from "vitest";
import { buildOverpassQuery, formatDistance, rankNearbyCafes } from "./nearby-cafes";

// Real coordinates from the app's own data, so distances here are the actual
// ones a user standing at Café Kino would see.
const ORIGIN = { lat: 51.4641412, lng: -2.5893858 }; // Café Kino
const ELEMENTAL = { lat: 51.4641376, lng: -2.5898977 }; // ~36m away
const AIRBUS = { lat: 51.5130343, lng: -2.5775448 }; // several km away

describe("rankNearbyCafes", () => {
  it("returns an empty list for no elements", () => {
    expect(rankNearbyCafes([], ORIGIN)).toEqual([]);
  });

  it("filters out elements with no name — an unlabelled pin isn't pickable", () => {
    const results = rankNearbyCafes([{ id: 1, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: {} }], ORIGIN);
    expect(results).toEqual([]);
  });

  it("filters out elements with no tags at all", () => {
    const results = rankNearbyCafes([{ id: 1, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng }], ORIGIN);
    expect(results).toEqual([]);
  });

  it("sorts nearest first", () => {
    const results = rankNearbyCafes(
      [
        { id: 1, lat: AIRBUS.lat, lon: AIRBUS.lng, tags: { name: "Airbus Filton" } },
        { id: 2, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental Collective" } },
      ],
      ORIGIN,
    );
    expect(results.map((r) => r.name)).toEqual(["Elemental Collective", "Airbus Filton"]);
    expect(results[0].distanceM).toBeLessThan(results[1].distanceM);
  });

  it("caps the list at the given limit", () => {
    const elements = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      lat: ORIGIN.lat + i * 0.001,
      lon: ORIGIN.lng,
      tags: { name: `Cafe ${i}` },
    }));
    expect(rankNearbyCafes(elements, ORIGIN, 3)).toHaveLength(3);
  });

  it("defaults to an 8-result cap", () => {
    const elements = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      lat: ORIGIN.lat + i * 0.001,
      lon: ORIGIN.lng,
      tags: { name: `Cafe ${i}` },
    }));
    expect(rankNearbyCafes(elements, ORIGIN)).toHaveLength(8);
  });

  // The bug that made this feature find almost nothing in a real city: most
  // city-centre cafes are mapped as a building way, which carries its
  // position under `center` rather than lat/lon.
  it("reads a way's position from `center`, not lat/lon", () => {
    const [result] = rankNearbyCafes(
      [
        {
          type: "way",
          id: 99,
          center: { lat: ELEMENTAL.lat, lon: ELEMENTAL.lng },
          tags: { name: "Elemental Collective" },
        },
      ],
      ORIGIN,
    );
    expect(result.lat).toBe(ELEMENTAL.lat);
    expect(result.lng).toBe(ELEMENTAL.lng);
    expect(result.distanceM).toBeGreaterThan(0);
  });

  it("drops a way that has no center — there is nowhere to put its pin", () => {
    expect(rankNearbyCafes([{ type: "way", id: 99, tags: { name: "Elemental" } }], ORIGIN)).toEqual([]);
  });

  it("merges the node and way copies of one venue, keeping the nearer", () => {
    const results = rankNearbyCafes(
      [
        { type: "way", id: 2, center: { lat: ELEMENTAL.lat, lon: ELEMENTAL.lng }, tags: { name: "Café Kino" } },
        { type: "node", id: 1, lat: ORIGIN.lat, lon: ORIGIN.lng, tags: { name: "Cafe  KINO" } },
      ],
      ORIGIN,
    );
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("osm:node/1");
  });

  it("keeps two same-named venues that are genuinely far apart", () => {
    const results = rankNearbyCafes(
      [
        { type: "node", id: 1, lat: ORIGIN.lat, lon: ORIGIN.lng, tags: { name: "Costa" } },
        { type: "node", id: 2, lat: AIRBUS.lat, lon: AIRBUS.lng, tags: { name: "Costa" } },
      ],
      ORIGIN,
    );
    expect(results).toHaveLength(2);
  });

  it("builds a street address from addr:housenumber/street/city", () => {
    const [result] = rankNearbyCafes(
      [
        {
          id: 1,
          lat: ELEMENTAL.lat,
          lon: ELEMENTAL.lng,
          tags: {
            name: "Elemental Collective",
            "addr:housenumber": "16",
            "addr:street": "Cheese Lane",
            "addr:city": "Bristol",
          },
        },
      ],
      ORIGIN,
    );
    expect(result.address).toBe("16 Cheese Lane, Bristol");
  });

  it("falls back to just the city when street tags are missing", () => {
    const [result] = rankNearbyCafes(
      [
        {
          id: 1,
          lat: ELEMENTAL.lat,
          lon: ELEMENTAL.lng,
          tags: { name: "Elemental Collective", "addr:city": "Bristol" },
        },
      ],
      ORIGIN,
    );
    expect(result.address).toBe("Bristol");
  });

  it("returns a null address when no addr tags exist at all", () => {
    const [result] = rankNearbyCafes(
      [{ id: 1, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental Collective" } }],
      ORIGIN,
    );
    expect(result.address).toBeNull();
  });

  it("gives each result a stable, React-key-safe id qualified by OSM element type", () => {
    const [node] = rankNearbyCafes(
      [{ type: "node", id: 4821, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental" } }],
      ORIGIN,
    );
    expect(node.id).toBe("osm:node/4821");

    // A way and a node can share a numeric id, so the type has to be part of
    // the key or React sees one element where there are two.
    const [way] = rankNearbyCafes(
      [{ type: "way", id: 4821, center: { lat: ELEMENTAL.lat, lon: ELEMENTAL.lng }, tags: { name: "Elemental" } }],
      ORIGIN,
    );
    expect(way.id).toBe("osm:way/4821");
  });
});

describe("buildOverpassQuery", () => {
  it("queries nodes, ways and relations — not nodes alone", () => {
    const q = buildOverpassQuery(51.45, -2.58, 800);
    expect(q).toContain("nwr[");
    expect(q).not.toContain("node[");
  });

  it("asks for `out center`, without which ways come back with no position", () => {
    expect(buildOverpassQuery(51.45, -2.58, 800)).toContain("out center");
  });

  it("covers the coffee tags beyond amenity=cafe", () => {
    const q = buildOverpassQuery(51.45, -2.58, 800);
    expect(q).toContain('"amenity"="cafe"');
    expect(q).toContain('"shop"="coffee"');
    expect(q).toContain('"cuisine"="coffee_shop"');
  });

  it("embeds the origin and radius in every around clause", () => {
    const q = buildOverpassQuery(51.45, -2.58, 800);
    expect(q.match(/\(around:800,51\.45,-2\.58\)/g)).toHaveLength(3);
  });
});

describe("formatDistance", () => {
  it("shows metres, rounded, under 1km", () => {
    expect(formatDistance(0)).toBe("0m");
    expect(formatDistance(42.4)).toBe("42m");
    expect(formatDistance(999)).toBe("999m");
  });

  it("switches to kilometres with one decimal at 1km and above", () => {
    expect(formatDistance(1000)).toBe("1.0km");
    expect(formatDistance(1234)).toBe("1.2km");
    expect(formatDistance(5678)).toBe("5.7km");
  });
});
