// Continuous rust -> amber -> olive -> moss ramp, spec #palette "Rating ramp (1-10, continuous)".
const RAMP: { stop: number; rgb: [number, number, number] }[] = [
  { stop: 1, rgb: [193, 67, 47] }, // rust
  { stop: 4, rgb: [199, 122, 42] }, // amber
  { stop: 7, rgb: [168, 149, 44] }, // olive
  { stop: 10, rgb: [94, 138, 62] }, // moss
];

export function ratingColor(rating: number): string {
  const r = Math.max(1, Math.min(10, rating));
  for (let i = 0; i < RAMP.length - 1; i++) {
    const a = RAMP[i];
    const b = RAMP[i + 1];
    if (r >= a.stop && r <= b.stop) {
      const t = (r - a.stop) / (b.stop - a.stop);
      const rgb = a.rgb.map((c, idx) => Math.round(c + (b.rgb[idx] - c) * t));
      return `rgb(${rgb.join(",")})`;
    }
  }
  return `rgb(${RAMP[RAMP.length - 1].rgb.join(",")})`;
}
