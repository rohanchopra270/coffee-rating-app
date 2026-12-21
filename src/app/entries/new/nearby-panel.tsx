"use client";

import type { ReactNode } from "react";
import { Spinner } from "@/components/spinner";
import { formatDistance, type NearbyCafe, SEARCH_RADIUS_M } from "@/lib/nearby-cafes";

// Every distinct thing that can happen to the nearby lookup, kept apart so
// the panel can say which one it was. The first version collapsed all of
// these to an empty array and rendered nothing at all, so a denied location
// permission, a rate-limited Overpass and a genuinely empty street were one
// indistinguishable silence — the feature simply looked absent.
export type NearbyState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "loading" }
  | { status: "ready"; cafes: NearbyCafe[]; savedOnly?: boolean }
  | { status: "denied" }
  | { status: "failed" };

function NearbyNote({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-3 py-2">
      <p className="text-sm text-muted">{children}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 text-sm font-medium text-foreground underline underline-offset-2"
        >
          Try again
        </button>
      )}
    </div>
  );
}

// Sits directly under the search bar as an attached suggestions panel, so
// opening the wizard from the map's + shows what's around you before you
// type anything.
export function NearbyPanel({
  state,
  onPick,
  onRetry,
}: {
  state: NearbyState;
  onPick: (c: NearbyCafe) => void;
  onRetry: () => void;
}) {
  if (state.status === "idle") return null;

  const body = () => {
    switch (state.status) {
      case "locating":
      case "loading":
        return (
          <p className="flex items-center gap-2 px-1 text-sm text-muted">
            <Spinner className="h-4 w-4" />
            {state.status === "locating" ? "Finding your location…" : "Looking for cafes near you…"}
          </p>
        );
      case "denied":
        return (
          <NearbyNote onRetry={onRetry}>
            Location is off, so there&apos;s nothing to suggest. Search by name above, or drop a pin.
          </NearbyNote>
        );
      case "failed":
        return (
          <NearbyNote onRetry={onRetry}>
            The map services aren&apos;t answering. Search by name above, or drop a pin.
          </NearbyNote>
        );
      case "ready":
        if (state.cafes.length === 0) {
          return <NearbyNote onRetry={onRetry}>No cafes mapped within {SEARCH_RADIUS_M}m of you.</NearbyNote>;
        }
        return (
          <>
            {state.savedOnly && (
              <p className="flex flex-wrap gap-x-2 text-xs text-muted">
                The map services aren&apos;t answering, so these are only cafes already logged.
                <button type="button" onClick={onRetry} className="font-medium text-foreground underline underline-offset-2">
                  Try again
                </button>
              </p>
            )}
            <ul className="flex flex-col gap-1">
              {state.cafes.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onPick(c)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface-sunken px-3 py-2 text-left text-sm text-foreground"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{c.name}</span>
                      {c.address && <span className="block truncate text-xs text-muted">{c.address}</span>}
                    </span>
                    <span className="flex-shrink-0 text-xs text-muted">{formatDistance(c.distanceM)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        );
    }
  };

  return (
    <div className="flex flex-col gap-1.5" data-testid="nearby-panel">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Nearby <span className="font-normal normal-case tracking-normal">· from OpenStreetMap</span>
      </p>
      {body()}
    </div>
  );
}
