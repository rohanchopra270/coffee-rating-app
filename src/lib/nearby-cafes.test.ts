import { describe, expect, it } from "vitest";
import {
  buildOverpassQuery,
  fetchNearbyCafes,
  formatDistance,
  mergeNearby,
  type NearbyCafe,
  type NearbySource,
  photonToElements,
  rankNearbyCafes,
} from "./nearby-cafes";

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

describe("photonToElements", () => {
  it("gives Photon results the same name, address and position as Overpass ones", () => {
    const elements = photonToElements([
      {
        geometry: { coordinates: [ELEMENTAL.lng, ELEMENTAL.lat] },
        properties: {
          osm_type: "W",
          osm_id: 7,
          name: "Elemental Collective",
          housenumber: "16",
          street: "Cheese Lane",
          city: "Bristol",
        },
      },
      { geometry: { coordinates: [ORIGIN.lng, ORIGIN.lat] }, properties: { osm_type: "N", osm_id: 8 } },
    ]);
    const cafes = rankNearbyCafes(elements, ORIGIN);
    expect(cafes).toHaveLength(1); // the unnamed one is dropped
    expect(cafes[0]).toMatchObject({
      id: "osm:way/7",
      name: "Elemental Collective",
      address: "16 Cheese Lane, Bristol",
      lat: ELEMENTAL.lat,
    });
  });
});

describe("mergeNearby", () => {
  const found = rankNearbyCafes(
    [
      { type: "node", id: 1, lat: ORIGIN.lat, lon: ORIGIN.lng, tags: { name: "Cafe Kino" } },
      { type: "node", id: 2, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental Collective" } },
    ],
    ORIGIN,
  );

  it("prefers our own record of a cafe, so logging there reuses it", () => {
    const saved = [{ id: "k", name: "Café Kino", lat: ORIGIN.lat + 0.0001, lng: ORIGIN.lng, address: null }];
    const merged = mergeNearby(saved, found, ORIGIN);
    expect(merged.map((c) => [c.name, c.savedId])).toEqual([
      ["Café Kino", "k"],
      ["Elemental Collective", undefined],
    ]);
  });

  it("works from saved cafes alone, and leaves out distant ones", () => {
    const saved = [
      { id: "far", name: "Airbus Filton", ...AIRBUS, address: null },
      { id: "near", name: "Elemental", ...ELEMENTAL, address: null },
    ];
    expect(mergeNearby(saved, [], ORIGIN).map((c) => c.savedId)).toEqual(["near"]);
  });
});

describe("fetchNearbyCafes", () => {
  const cafe = (name: string): NearbyCafe => ({ id: name, name, lat: 0, lng: 0, address: null, distanceM: 1 });
  const after = (ms: number, outcome: NearbyCafe[] | "fail"): NearbySource => () =>
    new Promise((resolve, reject) =>
      setTimeout(() => (outcome === "fail" ? reject(new Error()) : resolve(outcome)), ms),
    );
  const run = (sources: NearbySource[]) =>
    fetchNearbyCafes(0, 0, 800, { sources, nextAfterMs: 30, giveUpAfterMs: 200 });

  it("moves straight on when a service fails", async () => {
    expect(await run([after(0, "fail"), after(0, [cafe("b")])])).toEqual({ ok: true, cafes: [cafe("b")] });
  });

  it("doesn't wait for a service that has gone quiet", async () => {
    const started = Date.now();
    expect(await run([after(10_000, "fail"), after(0, [cafe("b")])])).toEqual({ ok: true, cafes: [cafe("b")] });
    expect(Date.now() - started).toBeLessThan(150);
  });

  it("still takes a slow answer if it is the only one with cafes", async () => {
    expect(await run([after(80, [cafe("slow")]), after(0, "fail"), after(0, [])])).toEqual({
      ok: true,
      cafes: [cafe("slow")],
    });
  });

  it("leaves the others alone when the first one answers", async () => {
    let asked = false;
    const second: NearbySource = async () => {
      asked = true;
      return [];
    };
    await run([after(0, [cafe("a")]), second]);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(asked).toBe(false);
  });

  it("tells an empty street apart from every service being down", async () => {
    expect(await run([after(0, "fail"), after(0, [])])).toEqual({ ok: true, cafes: [] });
    expect(await run([after(0, "fail"), after(0, "fail")])).toEqual({ ok: false });
    expect(await run([after(10_000, "fail")])).toEqual({ ok: false });
  });
});
