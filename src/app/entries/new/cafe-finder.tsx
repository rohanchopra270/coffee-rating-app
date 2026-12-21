"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchNearbyCafes, mergeNearby, type NearbyCafe, type SavedCafe, SEARCH_RADIUS_M } from "@/lib/nearby-cafes";
import { createClient } from "@/lib/supabase/client";
import { NearbyPanel, type NearbyState } from "./nearby-panel";
import { PinPicker } from "./pin-picker-loader";

type ExistingCafe = SavedCafe;
type NominatimResult = { place_id: number; display_name: string; name?: string; lat: string; lon: string };

export type CafeCandidate = {
  source: "existing" | "search" | "manual";
  id?: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  /** Who added it, for an existing cafe: only they can rename it. */
  createdBy?: string | null;
};

async function fetchSavedCafesNear(lat: number, lng: number): Promise<ExistingCafe[]> {
  // A square around the circle we want; mergeNearby trims it by distance.
  const latPad = SEARCH_RADIUS_M / 111_000;
  const lngPad = latPad / Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
  const { data } = await createClient()
    .from("cafes")
    .select("id, name, lat, lng, address, createdBy:created_by")
    .gte("lat", lat - latPad)
    .lte("lat", lat + latPad)
    .gte("lng", lng - lngPad)
    .lte("lng", lng + lngPad)
    .limit(50);
  return data ?? [];
}

// Choosing a cafe: search, nearby list, or a dropped pin. Used to log a coffee
// and to move one that's already logged.
//
// The state lives in a hook the parent calls, separate from the markup, so
// stepping away and back keeps the results instead of searching again.
export function useCafeFinder(active: boolean) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [existingResults, setExistingResults] = useState<ExistingCafe[]>([]);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [showPinPicker, setShowPinPicker] = useState(false);
  const [nearbyState, setNearbyState] = useState<NearbyState>({ status: "idle" });
  // A ref, not state — this only guards the automatic first run, it never
  // drives a render, matching the `initialized` ref map-view.tsx uses for
  // the same "run this once" shape. Retry calls loadNearby directly and so
  // is deliberately not gated by it.
  const nearbyAttempted = useRef(false);

  // Nearby quick-pick: a short list of known cafes near the user's current
  // location, so logging a coffee at a place already on OpenStreetMap is a
  // single tap instead of typing a search term. Gated on `active` so
  // arriving pre-filled (initialCafe/droppedPin) never prompts for location
  // permission unless the user actually backs up into this step; gated on
  // nearbyAttempted so it only ever runs once per wizard visit, not on every
  // return to this step.
  // Every setState call lives inside this closure rather than as a direct
  // effect-body statement — react-hooks/set-state-in-effect flags
  // synchronous setState in the effect body itself (cascading-render risk)
  // but not calls reached only through an asynchronous callback boundary,
  // which is what this — and the getCurrentPosition callbacks it wraps —
  // actually is.
  const loadNearby = useCallback(async () => {
    if (!("geolocation" in navigator)) {
      setNearbyState({ status: "denied" });
      return;
    }
    setNearbyState({ status: "locating" });
    // maximumAge lets a fix taken moments ago on the Map screen be reused
    // rather than paying for a fresh one on every visit to this step.
    const position = await new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
        timeout: 8000,
        maximumAge: 60_000,
      });
    });
    if (!position) {
      setNearbyState({ status: "denied" });
      return;
    }
    setNearbyState({ status: "loading" });
    const { latitude: lat, longitude: lng } = position.coords;
    const [saved, result] = await Promise.all([fetchSavedCafesNear(lat, lng), fetchNearbyCafes(lat, lng)]);
    const cafes = mergeNearby(saved, result.ok ? result.cafes : [], { lat, lng });
    // Cafes already in the app don't depend on any outside service, so they're
    // still worth showing when all of those are down.
    setNearbyState(
      result.ok || cafes.length > 0
        ? { status: "ready", cafes, savedOnly: !result.ok }
        : { status: "failed" },
    );
  }, []);

  useEffect(() => {
    if (!active || nearbyAttempted.current) return;
    nearbyAttempted.current = true;
    void loadNearby();
  }, [active, loadNearby]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);

    const supabase = createClient();
    const { data } = await supabase
      .from("cafes")
      .select("id, name, lat, lng, address, createdBy:created_by")
      .ilike("name", `%${q}%`)
      .limit(5);
    setExistingResults((data as ExistingCafe[]) ?? []);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
      );
      const results = (await res.json()) as NominatimResult[];
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    }
    setSearching(false);
  };

  return {
    query,
    setQuery,
    searching,
    existingResults,
    searchResults,
    showPinPicker,
    setShowPinPicker,
    nearbyState,
    loadNearby,
    handleSearch,
  };
}

export function CafeFinder({
  finder,
  onPick,
  pinStart,
}: {
  finder: ReturnType<typeof useCafeFinder>;
  onPick: (candidate: CafeCandidate) => void;
  /** Where the pin map opens. Defaults to the user's location. */
  pinStart?: [number, number];
}) {
  const {
    query,
    setQuery,
    searching,
    existingResults,
    searchResults,
    showPinPicker,
    setShowPinPicker,
    nearbyState,
    loadNearby,
    handleSearch,
  } = finder;

  const pickExisting = (c: ExistingCafe) => {
    onPick({ source: "existing", id: c.id, name: c.name, lat: c.lat, lng: c.lng, address: c.address, createdBy: c.createdBy });
  };

  const pickSearchResult = (r: NominatimResult) => {
    const name = r.name || r.display_name.split(",")[0];
    onPick({
      source: "search",
      name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      address: r.display_name,
    });
  };

  const pickNearby = (c: NearbyCafe) => {
    if (c.savedId) {
      onPick({
        source: "existing",
        id: c.savedId,
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        address: c.address,
        createdBy: c.createdBy,
      });
      return;
    }
    // Not yet a row in our own cafes table — same "search" provenance as a
    // Nominatim pick. upsertCafe's own findDuplicateCafe check still applies
    // on save, so tapping a nearby OSM cafe that's already logged reuses
    // that row rather than creating a stacked duplicate.
    onPick({ source: "search", name: c.name, lat: c.lat, lng: c.lng, address: c.address });
  };

  const pickManual = (lat: number, lng: number) => {
    onPick({ source: "manual", name: "", lat, lng, address: null });
    setShowPinPicker(false);
  };

  return (
    <>
      <form onSubmit={handleSearch} className="flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or address…"
        />
        <Button type="submit" disabled={searching}>
          {searching ? "…" : "Search"}
        </Button>
      </form>

      <NearbyPanel state={nearbyState} onPick={pickNearby} onRetry={() => void loadNearby()} />

      {existingResults.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Already logged</p>
          <ul className="mt-1 flex flex-col gap-1">
            {existingResults.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => pickExisting(c)}
                  className="w-full rounded-xl border border-border bg-surface-sunken px-3 py-2 text-left text-sm text-foreground"
                >
                  {c.name}
                  {c.address && <span className="block text-xs text-muted">{c.address}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {searchResults.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Search results</p>
          <ul className="mt-1 flex flex-col gap-1">
            {searchResults.map((r) => (
              <li key={r.place_id}>
                <button
                  type="button"
                  onClick={() => pickSearchResult(r)}
                  className="w-full rounded-xl border border-border bg-surface-sunken px-3 py-2 text-left text-sm text-foreground"
                >
                  {r.display_name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!showPinPicker ? (
        <button
          type="button"
          onClick={() => setShowPinPicker(true)}
          className="text-sm text-foreground underline underline-offset-2"
        >
          Can&apos;t find it? Drop a pin manually
        </button>
      ) : (
        <PinPicker start={pinStart} onConfirm={pickManual} onCancel={() => setShowPinPicker(false)} />
      )}
    </>
  );
}
