"use client";

import { Chip } from "./chip";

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
      <div className="mt-2 flex items-center gap-3">
        <input
          type="range"
          min={1}
          max={10}
          value={minRating}
          onChange={(e) => onChange({ minRating: Math.min(Number(e.target.value), maxRating) })}
          className="w-full"
        />
        <input
          type="range"
          min={1}
          max={10}
          value={maxRating}
          onChange={(e) => onChange({ maxRating: Math.max(Number(e.target.value), minRating) })}
          className="w-full"
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        {minRating} – {maxRating}
      </p>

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
