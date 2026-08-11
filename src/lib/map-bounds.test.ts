import { describe, expect, it } from "vitest";
import { beansBounds, beansKey } from "./map-bounds";

// The bug these cover: the map's viewport came from GPS, then a geocode of
// home_city, then a hardcoded London default. With entries in Bristol, any
// fallback framed London — which shares a latitude with Bristol and differs
// only in longitude, so the map looked fine and simply had no beans on it.
const CAFE_KINO = { lat: 51.4641412, lng: -2.5893858 };
const ELEMENTAL = { lat: 51.4641376, lng: -2.5898977 };
const STARBUCKS = { lat: 51.5083893, lng: -2.5748536 };
const LONDON = { lat: 51.5074, lng: -0.1278 };

describe("beansBounds", () => {
  it("returns null when there is nothing to frame", () => {
    expect(beansBounds([])).toBeNull();
  });

  it("frames a single bean as a degenerate box around it", () => {
    expect(beansBounds([CAFE_KINO])).toEqual([
      [CAFE_KINO.lat, CAFE_KINO.lng],
      [CAFE_KINO.lat, CAFE_KINO.lng],
    ]);
  });

  it("spans every bean, south-west corner first", () => {
    const bounds = beansBounds([CAFE_KINO, ELEMENTAL, STARBUCKS])!;
    const [[south, west], [north, east]] = bounds;

    expect(south).toBeCloseTo(51.4641376, 6);
    expect(north).toBeCloseTo(51.5083893, 6);
    expect(west).toBeCloseTo(-2.5898977, 6);
    expect(east).toBeCloseTo(-2.5748536, 6);
    expect(south).toBeLessThanOrEqual(north);
    expect(west).toBeLessThanOrEqual(east);
  });

  it("contains the real Bristol beans and excludes the London default", () => {
    const [[south, west], [north, east]] = beansBounds([CAFE_KINO, ELEMENTAL, STARBUCKS])!;
    const contains = (p: { lat: number; lng: number }) =>
      p.lat >= south && p.lat <= north && p.lng >= west && p.lng <= east;

    expect(contains(CAFE_KINO)).toBe(true);
    expect(contains(ELEMENTAL)).toBe(true);
    expect(contains(STARBUCKS)).toBe(true);
    // The latitude alone would have matched — it's longitude that puts the
    // old default 170km away, which is exactly why the failure looked like
    // an empty map rather than a broken one.
    expect(LONDON.lat >= south && LONDON.lat <= north).toBe(true);
    expect(contains(LONDON)).toBe(false);
  });

  it("ignores points with non-finite coordinates rather than poisoning the box", () => {
    const bounds = beansBounds([CAFE_KINO, { lat: NaN, lng: NaN }])!;
    expect(bounds).toEqual([
      [CAFE_KINO.lat, CAFE_KINO.lng],
      [CAFE_KINO.lat, CAFE_KINO.lng],
    ]);
  });

  it("returns null when every point is unusable", () => {
    expect(beansBounds([{ lat: NaN, lng: 0 }, { lat: 0, lng: Infinity }])).toBeNull();
  });
});

describe("beansKey", () => {
  it("is stable regardless of order, so re-renders don't refit the map", () => {
    expect(beansKey(["b", "a", "c"])).toBe(beansKey(["c", "b", "a"]));
  });

  it("changes when the filter changes which beans are shown", () => {
    expect(beansKey(["a", "b"])).not.toBe(beansKey(["a"]));
  });

  it("distinguishes an empty set from a populated one", () => {
    expect(beansKey([])).not.toBe(beansKey(["a"]));
  });
});
