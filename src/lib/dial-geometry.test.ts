import { describe, expect, it } from "vitest";
import {
  MAX_VALUE,
  MIN_VALUE,
  START_ANGLE,
  SWEEP,
  angleForValue,
  valueForAngle,
  valueForPoint,
} from "./dial-geometry";

describe("angleForValue", () => {
  it("puts 1 at the arc start and 10 at the arc end", () => {
    expect(angleForValue(1)).toBe(START_ANGLE);
    expect(angleForValue(10)).toBe(START_ANGLE + SWEEP);
  });

  it("clamps values outside 1–10", () => {
    expect(angleForValue(0)).toBe(START_ANGLE);
    expect(angleForValue(99)).toBe(START_ANGLE + SWEEP);
  });
});

describe("valueForAngle", () => {
  it("maps the arc endpoints to 1 and 10", () => {
    expect(valueForAngle(START_ANGLE)).toBe(1);
    expect(valueForAngle(START_ANGLE + SWEEP)).toBe(10);
  });

  it("maps the top of the dial to the middle of the range", () => {
    // 270° in SVG coords is straight up, halfway round a 270° sweep.
    expect(valueForAngle(270)).toBe(6);
  });

  it("round-trips every value through its own angle", () => {
    for (let v = MIN_VALUE; v <= MAX_VALUE; v++) {
      expect(valueForAngle(angleForValue(v))).toBe(v);
    }
  });

  it("normalises angles regardless of how they are wound", () => {
    expect(valueForAngle(START_ANGLE + 360)).toBe(1);
    expect(valueForAngle(START_ANGLE - 360)).toBe(1);
    expect(valueForAngle(-225)).toBe(1); // 135 - 360
  });

  // Regression: the original implementation clamped the whole bottom gap to
  // the high end, so a pointer one degree short of the "1" end returned 10.
  it("snaps gap angles to the nearer end, not always the high end", () => {
    expect(valueForAngle(134)).toBe(1); // just before the start of the arc
    expect(valueForAngle(100)).toBe(1); // deep in the gap, nearer the start
    expect(valueForAngle(46)).toBe(10); // just past the end of the arc
    expect(valueForAngle(80)).toBe(10); // in the gap, nearer the end
  });

  it("never returns a value outside 1–10 for any angle", () => {
    for (let deg = -720; deg <= 720; deg += 1) {
      const v = valueForAngle(deg);
      expect(v).toBeGreaterThanOrEqual(MIN_VALUE);
      expect(v).toBeLessThanOrEqual(MAX_VALUE);
      expect(Number.isInteger(v)).toBe(true);
    }
  });
});

describe("valueForPoint", () => {
  const size = 220;
  const rect = { left: 0, top: 0, width: 220, height: 220 };

  it("reads a pointer at the arc start as 1", () => {
    // 135° from centre (110,110) at radius 90 → lower-left.
    const x = 110 + 90 * Math.cos((135 * Math.PI) / 180);
    const y = 110 + 90 * Math.sin((135 * Math.PI) / 180);
    expect(valueForPoint(x, y, rect, size)).toBe(1);
  });

  it("reads a pointer at the arc end as 10", () => {
    const x = 110 + 90 * Math.cos((45 * Math.PI) / 180);
    const y = 110 + 90 * Math.sin((45 * Math.PI) / 180);
    expect(valueForPoint(x, y, rect, size)).toBe(10);
  });

  it("reads straight up as the middle of the range", () => {
    expect(valueForPoint(110, 20, rect, size)).toBe(6);
  });

  it("accounts for a scaled/offset bounding box", () => {
    // Same logical point, but the SVG is rendered half-size and offset.
    const scaled = { left: 50, top: 30, width: 110, height: 110 };
    expect(valueForPoint(50 + 55, 30 + 10, scaled, size)).toBe(6);
  });
});
