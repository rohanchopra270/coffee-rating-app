"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Chip, CHIP_ACTIVE, CHIP_BASE, CHIP_INACTIVE } from "./chip";
import { ChevronDownIcon } from "./icons";

type ClubOption = { id: string; name: string };

const MAX_LINES = 2;

// My Map / All / one chip per club, shared by the Map and Feed.
//
// Once the chips would need a third line, every club folds into one "Select
// Coffee Club" list, so the row can't keep growing over the map. A native
// <select> rather than a custom menu: phones open their own picker for it,
// which stays usable however many clubs there are.
//
// Whether they fit depends on names, font and screen width, so it's measured
// on a hidden copy of the full row. Measuring the visible row wouldn't work:
// folding it makes it fit, which would unfold it again.
export function ClubFilter({
  clubs,
  value,
  onChange,
  children,
}: {
  clubs: ClubOption[];
  value: string;
  onChange: (club: string) => void;
  /** Buttons that share the row, after the chips. */
  children?: ReactNode;
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    const row = measureRef.current;
    if (!row) return;
    const measure = () => {
      const lines = new Set(Array.from(row.children, (el) => (el as HTMLElement).offsetTop));
      setFolded(lines.size > MAX_LINES);
    };
    // Observing also fires once straight away, before the first paint.
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [clubs]);

  const fixedChips = (
    <>
      <Chip active={value === "mine"} onClick={() => onChange("mine")}>
        My Map
      </Chip>
      {/* "All", not "All clubs": it includes personal My Map entries too, so
          labelling it by clubs would misdescribe the set. */}
      <Chip active={value === "all"} onClick={() => onChange("all")}>
        All
      </Chip>
    </>
  );
  const clubChips = clubs.map((c) => (
    <Chip key={c.id} active={value === c.id} onClick={() => onChange(c.id)}>
      {c.name}
    </Chip>
  ));
  const clubSelected = clubs.some((c) => c.id === value);

  return (
    <div className="relative">
      <div
        ref={measureRef}
        aria-hidden
        inert
        className="pointer-events-none invisible absolute inset-x-0 top-0 flex flex-wrap items-center gap-2"
      >
        {fixedChips}
        {clubChips}
        {children}
      </div>

      <div className="flex flex-wrap items-center gap-2 *:pointer-events-auto">
        {fixedChips}
        {folded ? (
          <span className="relative inline-flex min-w-0 max-w-full">
            <select
              aria-label="Select Coffee Club"
              value={clubSelected ? value : ""}
              onChange={(e) => onChange(e.target.value)}
              className={`${CHIP_BASE} max-w-52 appearance-none truncate pr-8 ${
                clubSelected ? CHIP_ACTIVE : CHIP_INACTIVE
              }`}
            >
              <option value="" disabled>
                Select Coffee Club
              </option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              className={`pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                clubSelected ? "text-background" : "text-foreground"
              }`}
            />
          </span>
        ) : (
          clubChips
        )}
        {children}
      </div>
    </div>
  );
}
