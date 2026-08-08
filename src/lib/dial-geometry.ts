// Geometry for the arc rating dial (spec #beans "Rating dial").
// Extracted from the component so it can be unit-tested without a DOM —
// the pointer-angle math is the part most likely to be subtly wrong.
//
// The dial is a 270° arc with a gap at the bottom of the circle. Values
// increase clockwise from 1 at 135° (lower-left) to 10 at 405°/45°
// (lower-right). In SVG coordinates y grows downward, so 90° is straight
// down — the middle of the gap.
export const START_ANGLE = 135;
export const SWEEP = 270;
export const MIN_VALUE = 1;
export const MAX_VALUE = 10;

export function angleForValue(value: number): number {
  const clamped = Math.min(Math.max(value, MIN_VALUE), MAX_VALUE);
  return START_ANGLE + ((clamped - MIN_VALUE) / (MAX_VALUE - MIN_VALUE)) * SWEEP;
}

export function polarToCartesian(deg: number, center: number, radius: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: center + radius * Math.cos(rad), y: center + radius * Math.sin(rad) };
}

/**
 * Map a raw pointer angle (any degree value) to a 1–10 rating.
 *
 * Angles inside the bottom gap have no value of their own, so they snap to
 * whichever end of the arc is nearer: the gap is split at its midpoint.
 * Getting this wrong is not cosmetic — a naive clamp sends the entire gap
 * to one end, so releasing a drag just past the "1" end jumps to 10.
 */
export function valueForAngle(deg: number): number {
  // Offset clockwise from the arc's start, in [0, 360).
  const offset = ((deg - START_ANGLE) % 360 + 360) % 360;

  if (offset <= SWEEP) {
    return Math.round(MIN_VALUE + (offset / SWEEP) * (MAX_VALUE - MIN_VALUE));
  }

  // In the gap: nearer the end (just past 10) or the start (just before 1)?
  const gapMidpoint = SWEEP + (360 - SWEEP) / 2;
  return offset < gapMidpoint ? MAX_VALUE : MIN_VALUE;
}

/** Convert a pointer position into a rating, relative to the dial's box. */
export function valueForPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  size: number,
): number {
  const center = size / 2;
  const x = (clientX - rect.left) * (size / rect.width) - center;
  const y = (clientY - rect.top) * (size / rect.height) - center;
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return valueForAngle(deg);
}
