import { describe, expect, it } from "vitest";
import { formatDistance, rankNearbyCafes } from "./nearby-cafes";

// Real coordinates from the app's own data, so distances here are the actual
// ones a user standing at Café Kino would see.
const ORIGIN = { lat: 51.4641412, lng: -2.5893858 }; // Café Kino
const ELEMENTAL = { lat: 51.4641376, lng: -2.5898977 }; // ~36m away
const AIRBUS = { lat: 51.5130343, lng: -2.5775448 }; // several km away

describe("rankNearbyCafes", () => {
  it("returns an empty list for no elements", () => {
    expect(rankNearbyCafes([], ORIGIN)).toEqual([]);
  });

  it("filters out nodes with no name — an unlabelled pin isn't pickable", () => {
    const results = rankNearbyCafes(
      [{ id: 1, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: {} }],
      ORIGIN,
    );
    expect(results).toEqual([]);
  });

  it("filters out nodes with no tags at all", () => {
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
    const elements = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      lat: ORIGIN.lat + i * 0.0001,
      lon: ORIGIN.lng,
      tags: { name: `Cafe ${i}` },
    }));
    expect(rankNearbyCafes(elements, ORIGIN, 3)).toHaveLength(3);
  });

  it("defaults to a 6-result cap", () => {
    const elements = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      lat: ORIGIN.lat + i * 0.0001,
      lon: ORIGIN.lng,
      tags: { name: `Cafe ${i}` },
    }));
    expect(rankNearbyCafes(elements, ORIGIN)).toHaveLength(6);
  });

  it("builds a street address from addr:housenumber/street/city", () => {
    const [result] = rankNearbyCafes(
      [
        {
          id: 1,
          lat: ELEMENTAL.lat,
          lon: ELEMENTAL.lng,
          tags: { name: "Elemental Collective", "addr:housenumber": "16", "addr:street": "Cheese Lane", "addr:city": "Bristol" },
        },
      ],
      ORIGIN,
    );
    expect(result.address).toBe("16 Cheese Lane, Bristol");
  });

  it("falls back to just the city when street tags are missing", () => {
    const [result] = rankNearbyCafes(
      [{ id: 1, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental Collective", "addr:city": "Bristol" } }],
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

  it("gives each result a stable, React-key-safe id derived from the OSM node id", () => {
    const [result] = rankNearbyCafes(
      [{ id: 4821, lat: ELEMENTAL.lat, lon: ELEMENTAL.lng, tags: { name: "Elemental Collective" } }],
      ORIGIN,
    );
    expect(result.id).toBe("osm:4821");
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
