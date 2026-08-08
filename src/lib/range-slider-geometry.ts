// Pure geometry for the dual-handle rating-range slider, extracted for the
// same reason as dial-geometry.ts: pointer-to-value math is exactly the kind
// of thing that's subtly wrong in ways neither compilation nor a glance at
// the JSX would catch.
export const MIN_VALUE = 1;
export const MAX_VALUE = 10;

export function pctForValue(value: number): number {
  const clamped = Math.min(Math.max(value, MIN_VALUE), MAX_VALUE);
  return ((clamped - MIN_VALUE) / (MAX_VALUE - MIN_VALUE)) * 100;
}

export function valueForOffset(offsetX: number, trackWidth: number): number {
  if (trackWidth <= 0) return MIN_VALUE;
  const pct = Math.min(1, Math.max(0, offsetX / trackWidth));
  return Math.round(MIN_VALUE + pct * (MAX_VALUE - MIN_VALUE));
}
