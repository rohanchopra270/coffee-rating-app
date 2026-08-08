import { describe, expect, it } from "vitest";
import { MAX_VALUE, MIN_VALUE, pctForValue, valueForOffset } from "./range-slider-geometry";

describe("pctForValue", () => {
  it("maps the ends to 0% and 100%", () => {
    expect(pctForValue(MIN_VALUE)).toBe(0);
    expect(pctForValue(MAX_VALUE)).toBe(100);
  });

  it("clamps out-of-range values instead of extrapolating", () => {
    expect(pctForValue(0)).toBe(0);
    expect(pctForValue(-50)).toBe(0);
    expect(pctForValue(99)).toBe(100);
  });

  it("is linear at the midpoint", () => {
    expect(pctForValue(5.5)).toBeCloseTo(50, 5);
  });
});

describe("valueForOffset", () => {
  it("maps the track ends to 1 and 10", () => {
    expect(valueForOffset(0, 200)).toBe(1);
    expect(valueForOffset(200, 200)).toBe(10);
  });

  it("clamps offsets outside the track", () => {
    expect(valueForOffset(-50, 200)).toBe(1);
    expect(valueForOffset(9999, 200)).toBe(10);
  });

  it("rounds to the nearest integer", () => {
    expect(valueForOffset(100, 200)).toBe(6); // midpoint -> 1 + 0.5*9 = 5.5 -> rounds to 6
  });

  it("handles a zero-width track without dividing by zero", () => {
    expect(valueForOffset(50, 0)).toBe(MIN_VALUE);
    expect(Number.isFinite(valueForOffset(50, 0))).toBe(true);
  });

  it("round-trips every integer value through pctForValue", () => {
    const trackWidth = 200;
    for (let v = MIN_VALUE; v <= MAX_VALUE; v++) {
      const offset = (pctForValue(v) / 100) * trackWidth;
      expect(valueForOffset(offset, trackWidth)).toBe(v);
    }
  });
});
