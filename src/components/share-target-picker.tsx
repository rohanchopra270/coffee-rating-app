"use client";

import Link from "next/link";
import { Chip } from "@/components/chip";

type ClubOption = { id: string; name: string };

// Every entry always lands on the author's own My Map — sharing to a club
// is additive, not a replacement for that (spec #map "My Map"). Zero clubs
// selected below means "My Map only"; this is the whole answer to "just
// personal / one club / multiple clubs / all clubs" (spec #entry-flow
// "share target"): select none, one, several, or every club.
export function ShareTargetPicker({
  clubs,
  selected,
  onChange,
}: {
  clubs: ClubOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  if (clubs.length === 0) {
    return (
      <p className="text-xs text-muted">
        Saved to your My Map.{" "}
        <Link href="/clubs" className="underline underline-offset-2">
          Create or join a club
        </Link>{" "}
        to share it further.
      </p>
    );
  }

  const allSelected = selected.length === clubs.length;
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Also share to</span>
        <button
          type="button"
          onClick={() => onChange(allSelected ? [] : clubs.map((c) => c.id))}
          className="text-xs text-muted underline underline-offset-2"
        >
          {allSelected ? "Clear" : "All clubs"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Share to clubs">
        {clubs.map((c) => (
          <Chip key={c.id} active={selected.includes(c.id)} onClick={() => toggle(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <p className="text-xs text-muted" data-testid="share-target-summary">
        {selected.length === 0
          ? "Saved to your My Map only."
          : `Saved to My Map and shared to ${selected.length} club${selected.length > 1 ? "s" : ""}.`}
      </p>
    </div>
  );
}
