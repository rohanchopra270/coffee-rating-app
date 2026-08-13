import { describe, expect, it } from "vitest";
import { findDuplicateCafe, metresBetween, normalizeCafeName } from "./cafe-dedupe";

// The bug: rating a second coffee at a place already on the map inserted a
// second cafe row at byte-identical coordinates, so two beans stacked exactly
// and the newer rating was invisible. These are the real coordinates it
// happened at.
const KINO = { id: "kino", name: "Café Kino", lat: 51.4641412, lng: -2.5893858 };
const ELEMENTAL = { id: "elemental", name: "Elemental Collective", lat: 51.4641376, lng: -2.5898977 };
const AIRBUS = { id: "airbus", name: "Airbus Filton", lat: 51.5130343, lng: -2.5775448 };

describe("metresBetween", () => {
  it("is zero for the same point", () => {
    expect(metresBetween(KINO, KINO)).toBeCloseTo(0, 6);
  });

  it("measures the real ~36m gap between Kino and Elemental", () => {
    const d = metresBetween(KINO, ELEMENTAL);
    expect(d).toBeGreaterThan(30);
    expect(d).toBeLessThan(45);
  });

  it("measures kilometres across Bristol", () => {
    expect(metresBetween(KINO, AIRBUS)).toBeGreaterThan(5000);
  });

  it("is symmetric", () => {
    expect(metresBetween(KINO, AIRBUS)).toBeCloseTo(metresBetween(AIRBUS, KINO), 6);
  });
});

describe("normalizeCafeName", () => {
  it("ignores case, padding and repeated spaces", () => {
    expect(normalizeCafeName("  Café   KINO ")).toBe(normalizeCafeName("café kino"));
  });

  it("ignores diacritics, since search sources disagree about them", () => {
    expect(normalizeCafeName("Café Kino")).toBe("cafe kino");
  });
});

describe("findDuplicateCafe", () => {
  it("finds nothing in an empty map", () => {
    expect(findDuplicateCafe([], { name: "Café Kino", lat: KINO.lat, lng: KINO.lng })).toBeNull();
  });

  // The exact reported case: same search result picked a second time.
  it("matches an identical name at identical coordinates", () => {
    const found = findDuplicateCafe([KINO, ELEMENTAL, AIRBUS], {
      name: "Café Kino",
      lat: KINO.lat,
      lng: KINO.lng,
    });
    expect(found?.id).toBe("kino");
  });

  it("matches the same place through case and accent differences", () => {
    const found = findDuplicateCafe([KINO], { name: "cafe kino", lat: KINO.lat, lng: KINO.lng });
    expect(found?.id).toBe("kino");
  });

  it("matches the same name whose pin moved a few metres between providers", () => {
    const found = findDuplicateCafe([KINO], {
      name: "Café Kino",
      lat: KINO.lat + 0.0001, // ~11m north
      lng: KINO.lng,
    });
    expect(found?.id).toBe("kino");
  });

  it("matches an identical point even when renamed", () => {
    const found = findDuplicateCafe([KINO], {
      name: "Kino Coffee",
      lat: KINO.lat,
      lng: KINO.lng,
    });
    expect(found?.id).toBe("kino");
  });

  // The property that keeps this safe: genuinely different neighbouring
  // venues must stay separate. Kino and Elemental are ~36m apart and really
  // are two different cafes.
  it("keeps a different nearby venue separate", () => {
    const found = findDuplicateCafe([KINO], {
      name: "Elemental Collective",
      lat: ELEMENTAL.lat,
      lng: ELEMENTAL.lng,
    });
    expect(found).toBeNull();
  });

  it("keeps a same-named venue in another part of the city separate", () => {
    const found = findDuplicateCafe([{ ...KINO, id: "far", lat: 51.52, lng: -2.6 }], {
      name: "Café Kino",
      lat: KINO.lat,
      lng: KINO.lng,
    });
    expect(found).toBeNull();
  });

  it("returns the nearest when several could match", () => {
    const near = { id: "near", name: "Café Kino", lat: KINO.lat + 0.00002, lng: KINO.lng };
    const found = findDuplicateCafe([near, KINO], {
      name: "Café Kino",
      lat: KINO.lat,
      lng: KINO.lng,
    });
    expect(found?.id).toBe("kino");
  });
});
