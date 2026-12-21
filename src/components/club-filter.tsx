"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { selectedClubIds, toggleClub } from "@/lib/club-selection";
import { Chip, CHIP_ACTIVE, CHIP_BASE, CHIP_INACTIVE } from "./chip";
import { CheckIcon, ChevronDownIcon } from "./icons";

type ClubOption = { id: string; name: string };

// My Map / All / a list of clubs, shared by the Map and Feed.
//
// Clubs always live in the list, never as chips of their own, so the row is
// the same size however many there are and whatever is selected. The list
// stays open while ticking, since several clubs can be combined.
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
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = selectedClubIds(value);
  const count = clubs.filter((c) => selected.includes(c.id)).length;

  const choose = (next: string) => {
    setOpen(false);
    onChange(next);
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={value === "mine"} onClick={() => choose("mine")}>
          My Map
        </Chip>
        {/* "All", not "All clubs": it includes personal My Map entries too, so
            labelling it by clubs would misdescribe the set. */}
        <Chip active={value === "all"} onClick={() => choose("all")}>
          All
        </Chip>
        {clubs.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((v) => !v)}
            className={`${CHIP_BASE} gap-1.5 ${count > 0 ? CHIP_ACTIVE : CHIP_INACTIVE}`}
          >
            {count > 0 ? `Selected Clubs (${count})` : "Select Coffee Club"}
            <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
        {children}
      </div>

      {open && (
        <div
          id={listId}
          role="group"
          aria-label="Coffee Clubs"
          className="absolute left-0 top-11 z-[1100] flex max-h-64 w-full max-w-sm flex-col gap-1 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-2 shadow-lg"
        >
          {clubs.map((c) => {
            const checked = selected.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onChange(toggleClub(value, c.id))}
                className={`flex min-h-11 flex-shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 text-left text-sm font-medium ${
                  checked ? CHIP_ACTIVE : "text-foreground"
                }`}
              >
                <span className="truncate">{c.name}</span>
                {checked && <CheckIcon className="h-4 w-4 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
