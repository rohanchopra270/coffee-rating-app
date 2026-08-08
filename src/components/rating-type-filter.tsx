"use client";

import { Chip } from "./chip";
import { DualRangeSlider } from "./dual-range-slider";

export type EntryTypeFilter = "all" | "coffee" | "pastry";

export function RatingTypeFilter({
  minRating,
  maxRating,
  type,
  onChange,
}: {
  minRating: number;
  maxRating: number;
  type: EntryTypeFilter;
  onChange: (next: { minRating?: number; maxRating?: number; type?: EntryTypeFilter }) => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rating range</p>
      <DualRangeSlider
        min={minRating}
        max={maxRating}
        onChange={(next) => {
          // Only pass through keys that actually changed — the caller
          // merges this into the full filter object with a spread, so an
          // explicit `maxRating: undefined` would blow away the current
          // value instead of leaving it alone.
          const patch: { minRating?: number; maxRating?: number } = {};
          if (next.min !== undefined) patch.minRating = next.min;
          if (next.max !== undefined) patch.maxRating = next.max;
          onChange(patch);
        }}
      />

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Type</p>
      <div className="mt-2 flex gap-2">
        {(["all", "coffee", "pastry"] as const).map((t) => (
          <Chip key={t} active={type === t} onClick={() => onChange({ type: t })}>
            {t === "all" ? "Both" : t}
          </Chip>
        ))}
      </div>
    </div>
  );
}
