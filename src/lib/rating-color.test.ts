import { describe, expect, it } from "vitest";
import { ratingColor } from "./rating-color";

function parse(rgb: string): [number, number, number] {
  const m = rgb.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
  if (!m) throw new Error(`not an rgb() string: ${rgb}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

describe("ratingColor", () => {
  it("anchors the ramp endpoints on rust and moss", () => {
    expect(ratingColor(1)).toBe("rgb(193,67,47)"); // rust
    expect(ratingColor(10)).toBe("rgb(94,138,62)"); // moss
  });

  it("hits the amber and olive stops exactly", () => {
    expect(ratingColor(4)).toBe("rgb(199,122,42)"); // amber
    expect(ratingColor(7)).toBe("rgb(168,149,44)"); // olive
  });

  it("returns a valid rgb triple for every rating", () => {
    for (let v = 1; v <= 10; v++) {
      const [r, g, b] = parse(ratingColor(v));
      for (const c of [r, g, b]) {
        expect(Number.isInteger(c)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(255);
      }
    }
  });

  it("clamps out-of-range ratings to the ends rather than extrapolating", () => {
    expect(ratingColor(0)).toBe(ratingColor(1));
    expect(ratingColor(-5)).toBe(ratingColor(1));
    expect(ratingColor(11)).toBe(ratingColor(10));
    expect(ratingColor(999)).toBe(ratingColor(10));
  });

  it("moves continuously toward green as the rating rises", () => {
    // The ramp is warm->earthy: red falls and green climbs across the range.
    const first = parse(ratingColor(1));
    const last = parse(ratingColor(10));
    expect(last[0]).toBeLessThan(first[0]);
    expect(last[1]).toBeGreaterThan(first[1]);
  });

  it("interpolates between stops instead of snapping", () => {
    const at5 = ratingColor(5);
    expect(at5).not.toBe(ratingColor(4));
    expect(at5).not.toBe(ratingColor(7));
  });
});
