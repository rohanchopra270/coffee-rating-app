"use client";

import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { ClubFilter } from "@/components/club-filter";
import { PeriodPicker } from "@/components/period-picker";
import { RatingTypeFilter, type EntryTypeFilter } from "@/components/rating-type-filter";
import type { ClubOption } from "@/lib/coffee-data";
import { periodToParams, type PeriodFilter } from "@/lib/period-filter";

type Filters = { club: string; minRating: number; maxRating: number; type: EntryTypeFilter; period: PeriodFilter };

export function FeedFilters({ clubs, filters: savedFilters }: { clubs: ClubOption[]; filters: Filters }) {
  const router = useRouter();
  const [filters, showFilters] = useOptimistic(savedFilters); // see map-view.tsx
  const [open, setOpen] = useState(false);

  const update = (next: Partial<Filters>) => {
    const merged = { ...filters, ...next };
    const { period, periodValue } = periodToParams(merged.period);
    const qs = new URLSearchParams({
      club: merged.club,
      minRating: String(merged.minRating),
      maxRating: String(merged.maxRating),
      type: merged.type,
      period,
      ...(periodValue ? { periodValue } : {}),
    });
    startTransition(() => {
      showFilters(merged);
      router.push(`/feed?${qs.toString()}`);
    });
  };

  return (
    <div className="flex flex-col gap-2 border-b border-border bg-surface p-3">
      <ClubFilter clubs={clubs} value={filters.club} onChange={(club) => update({ club })}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto min-h-9 rounded-full border border-border px-3.5 text-xs font-medium text-foreground"
        >
          Filters
        </button>
      </ClubFilter>
      {open && (
        <>
          <RatingTypeFilter
            minRating={filters.minRating}
            maxRating={filters.maxRating}
            type={filters.type}
            onChange={update}
          />
          <PeriodPicker value={filters.period} onChange={(period) => update({ period })} />
        </>
      )}
    </div>
  );
}
