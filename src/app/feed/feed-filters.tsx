"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Chip } from "@/components/chip";
import { RatingTypeFilter, type EntryTypeFilter } from "@/components/rating-type-filter";
import type { ClubOption } from "@/lib/coffee-data";

type Filters = { club: string; minRating: number; maxRating: number; type: EntryTypeFilter };

export function FeedFilters({ clubs, filters }: { clubs: ClubOption[]; filters: Filters }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const update = (next: Partial<Filters>) => {
    const merged = { ...filters, ...next };
    const qs = new URLSearchParams({
      club: merged.club,
      minRating: String(merged.minRating),
      maxRating: String(merged.maxRating),
      type: merged.type,
    });
    router.push(`/feed?${qs.toString()}`);
  };

  return (
    <div className="flex flex-col gap-2 border-b border-border bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={filters.club === "all"} onClick={() => update({ club: "all" })}>
          All clubs
        </Chip>
        {clubs.map((c) => (
          <Chip key={c.id} active={filters.club === c.id} onClick={() => update({ club: c.id })}>
            {c.name}
          </Chip>
        ))}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground"
        >
          Filters
        </button>
      </div>
      {open && (
        <RatingTypeFilter
          minRating={filters.minRating}
          maxRating={filters.maxRating}
          type={filters.type}
          onChange={update}
        />
      )}
    </div>
  );
}
