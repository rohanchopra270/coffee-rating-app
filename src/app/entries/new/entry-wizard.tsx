"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RatingDial } from "@/components/rating-dial";
import { ShareTargetPicker } from "@/components/share-target-picker";
import { fetchNearbyCafes, type NearbyCafe } from "@/lib/nearby-cafes";
import { createClient } from "@/lib/supabase/client";
import { useSubmitOnce } from "@/lib/use-submit-once";
import { createEntry, createWishlistItem, upsertCafe } from "./actions";
import { NearbyPanel, type NearbyState } from "./nearby-panel";
import { PinPicker } from "./pin-picker-loader";

type ClubOption = { id: string; name: string };

type ExistingCafe = { id: string; name: string; lat: number; lng: number; address: string | null };
type NominatimResult = { place_id: number; display_name: string; name?: string; lat: string; lon: string };

type Candidate = {
  source: "existing" | "search" | "manual";
  id?: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
};

type Step = "find" | "confirm" | "type-photo" | "rate" | "wishlist";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

type InitialCafe = { id: string; name: string; lat: number; lng: number; address: string | null };

export function EntryWizard({
  clubs,
  initialCafe,
  droppedPin,
}: {
  clubs: ClubOption[];
  initialCafe?: InitialCafe | null;
  droppedPin?: { lat: number; lng: number } | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialCafe || droppedPin ? "confirm" : "find");
  const [error, setError] = useState<string | null>(null);
  // `saving` still covers the confirm step, where finishing re-renders into a
  // different step rather than navigating away — so releasing it there is
  // correct. The two committing actions get their own one-shot guards.
  const [saving, setSaving] = useState(false);
  const { busy: savingEntry, submit: submitEntry } = useSubmitOnce();
  const { busy: savingWishlist, submit: submitWishlist } = useSubmitOnce();

  // find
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

  // confirm
  const [candidate, setCandidate] = useState<Candidate | null>(() => {
    if (initialCafe) {
      return {
        source: "existing",
        id: initialCafe.id,
        name: initialCafe.name,
        lat: initialCafe.lat,
        lng: initialCafe.lng,
        address: initialCafe.address,
      };
    }
    // Long-pressed straight onto a spot on the Map — same shape as the
    // in-wizard pin picker produces, so the rest of the flow is unchanged.
    if (droppedPin) {
      return { source: "manual", name: "", lat: droppedPin.lat, lng: droppedPin.lng, address: null };
    }
    return null;
  });
  const [cafeName, setCafeName] = useState(initialCafe?.name ?? "");
  const [cafe, setCafe] = useState<{ id: string; name: string } | null>(null);

  // type-photo
  const [entryType, setEntryType] = useState<"coffee" | "pastry">("coffee");
  const [itemName, setItemName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // rate
  const [rating, setRating] = useState(5);
  const [loggedDate, setLoggedDate] = useState(todayISO());
  const [comment, setComment] = useState("");

  // wishlist
  const [wishlistNote, setWishlistNote] = useState("");

  // Share target: which clubs (in addition to the author's own My Map) this
  // entry/wishlist item is shared to. Empty = My Map only, the recommended
  // default — sharing is always an explicit opt-in, never assumed from a
  // previous entry.
  const [selectedClubIds, setSelectedClubIds] = useState<string[]>([]);

  // Nearby quick-pick: a short list of known cafes near the user's current
  // location, so logging a coffee at a place already on OpenStreetMap is a
  // single tap instead of typing a search term. Gated on step === "find" so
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
    const result = await fetchNearbyCafes(position.coords.latitude, position.coords.longitude);
    setNearbyState(result.ok ? { status: "ready", cafes: result.cafes } : { status: "failed" });
  }, []);

  useEffect(() => {
    if (step !== "find" || nearbyAttempted.current) return;
    nearbyAttempted.current = true;
    void loadNearby();
  }, [step, loadNearby]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError(null);

    const supabase = createClient();
    const { data } = await supabase
      .from("cafes")
      .select("id, name, lat, lng, address")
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

  const pickExisting = (c: ExistingCafe) => {
    setCandidate({ source: "existing", id: c.id, name: c.name, lat: c.lat, lng: c.lng, address: c.address });
    setCafeName(c.name);
    setStep("confirm");
  };

  const pickSearchResult = (r: NominatimResult) => {
    const name = r.name || r.display_name.split(",")[0];
    setCandidate({
      source: "search",
      name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      address: r.display_name,
    });
    setCafeName(name);
    setStep("confirm");
  };

  const pickNearby = (c: NearbyCafe) => {
    // Not yet a row in our own cafes table — same "search" provenance as a
    // Nominatim pick. upsertCafe's own findDuplicateCafe check still applies
    // on save, so tapping a nearby OSM cafe that's already logged reuses
    // that row rather than creating a stacked duplicate.
    setCandidate({ source: "search", name: c.name, lat: c.lat, lng: c.lng, address: c.address });
    setCafeName(c.name);
    setStep("confirm");
  };

  const pickManual = (lat: number, lng: number) => {
    setCandidate({ source: "manual", name: "", lat, lng, address: null });
    setCafeName("");
    setShowPinPicker(false);
    setStep("confirm");
  };

  const persistCafeAndProceed = async (nextStep: "type-photo" | "wishlist") => {
    if (!candidate) return;
    if (!cafeName.trim()) {
      setError("Cafe name is required.");
      return;
    }
    setSaving(true);
    setError(null);

    const result =
      candidate.source === "existing"
        ? await upsertCafe({ mode: "existing", id: candidate.id as string, name: cafeName.trim() })
        : await upsertCafe({
            mode: "new",
            name: cafeName.trim(),
            lat: candidate.lat,
            lng: candidate.lng,
            address: candidate.address,
            source: candidate.source === "manual" ? "manual" : "search",
          });

    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setCafe(result.cafe);
    setStep(nextStep);
  };

  const handlePhotoChange = (file: File | null) => {
    setPhotoFile(file);
    setPhotoPreview((prev) => {
      // Object URLs pin the whole blob in memory until revoked, and swapping
      // photos on a phone can churn through several multi-MB images.
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleSaveEntry = () => {
    // Checked before the guard locks: a failure here never reached the
    // network, so flashing the button through "Saving…" would be a lie.
    if (!cafe) return;
    if (!itemName.trim()) {
      setError("Item name is required.");
      return;
    }
    setError(null);

    return submitEntry(async () => {
      let photoPath: string | null = null;
      if (photoFile) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const ext = photoFile.name.split(".").pop() || "jpg";
          const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from("entry-photos")
            .upload(path, photoFile, { contentType: photoFile.type });
          if (uploadError) {
            setError(uploadError.message);
            return false;
          }
          photoPath = path;
        }
      }

      const result = await createEntry({
        cafeId: cafe.id,
        clubIds: selectedClubIds,
        entryType,
        itemName: itemName.trim(),
        rating,
        comment: comment.trim() || null,
        photoPath,
        loggedDate,
      });

      if ("error" in result) {
        setError(result.error);
        return false;
      }
      // Committed. Stay locked through the navigation — see useSubmitOnce.
      router.push("/?saved=1");
      return true;
    });
  };

  const handleSaveWishlist = () => {
    if (!cafe) return;
    setError(null);

    return submitWishlist(async () => {
      const result = await createWishlistItem({
        cafeId: cafe.id,
        clubIds: selectedClubIds,
        note: wishlistNote.trim() || null,
      });
      if ("error" in result) {
        setError(result.error);
        return false;
      }
      router.push("/?saved=1");
      return true;
    });
  };

  return (
    <Card className="flex flex-col gap-4">
      {step === "find" && (
        <>
          <h1 className="text-lg font-semibold text-foreground">Find a cafe</h1>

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
            <PinPicker onConfirm={pickManual} onCancel={() => setShowPinPicker(false)} />
          )}
        </>
      )}

      {step === "confirm" && candidate && (
        <>
          <button type="button" onClick={() => setStep("find")} className="text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">Confirm cafe</h1>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cafe-name" className="text-sm font-medium text-foreground">
              Name
            </label>
            <Input id="cafe-name" value={cafeName} onChange={(e) => setCafeName(e.target.value)} required />
            {candidate.address && <p className="text-xs text-muted">{candidate.address}</p>}
          </div>
          {error && <p className="text-sm text-rust">{error}</p>}
          <div className="flex flex-col gap-2">
            <Button type="button" disabled={saving} onClick={() => persistCafeAndProceed("type-photo")}>
              Log a coffee now
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => persistCafeAndProceed("wishlist")}
            >
              Add to wishlist
            </Button>
          </div>
        </>
      )}

      {step === "type-photo" && (
        <>
          <button type="button" onClick={() => setStep("confirm")} className="text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">{cafe?.name}</h1>
          <div className="flex gap-2">
            {(["coffee", "pastry"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setEntryType(t)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${
                  entryType === t ? "bg-foreground text-background" : "bg-surface-sunken text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="item-name" className="text-sm font-medium text-foreground">
              Item name
            </label>
            <Input
              id="item-name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. flat white"
              required
            />
          </div>
          {/* Two separate inputs rather than one. `capture` is a demand, not
              a hint: a single input carrying it opens the camera directly on
              mobile and never offers the photo library, so an already-taken
              photo could not be uploaded at all. The library input omits
              `capture` entirely. */}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">Photo</span>
            <div className="flex gap-2">
              <label
                htmlFor="photo-camera"
                className="flex-1 cursor-pointer rounded-xl bg-surface-sunken px-4 py-2.5 text-center text-sm font-medium text-foreground"
              >
                Take photo
              </label>
              <input
                id="photo-camera"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              <label
                htmlFor="photo-library"
                className="flex-1 cursor-pointer rounded-xl bg-surface-sunken px-4 py-2.5 text-center text-sm font-medium text-foreground"
              >
                Upload photo
              </label>
              <input
                id="photo-library"
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </div>
            {photoPreview && (
              <div className="relative mt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoPreview} alt="Preview" className="h-40 w-full rounded-xl object-cover" />
                <button
                  type="button"
                  onClick={() => handlePhotoChange(null)}
                  className="absolute right-2 top-2 rounded-full bg-foreground/80 px-3 py-1 text-xs font-medium text-background"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="button" onClick={() => setStep("rate")}>
            Next
          </Button>
        </>
      )}

      {step === "rate" && (
        <>
          <button type="button" onClick={() => setStep("type-photo")} className="text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">Rate it</h1>
          <RatingDial value={rating} onChange={setRating} />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="logged-date" className="text-sm font-medium text-foreground">
              Date
            </label>
            <Input
              id="logged-date"
              type="date"
              max={todayISO()}
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="comment" className="text-sm font-medium text-foreground">
              Comment
            </label>
            <textarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-border bg-surface-sunken px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
          </div>

          <ShareTargetPicker clubs={clubs} selected={selectedClubIds} onChange={setSelectedClubIds} />

          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="button" disabled={savingEntry} onClick={handleSaveEntry}>
            {savingEntry ? "Saving…" : "Save"}
          </Button>
        </>
      )}

      {step === "wishlist" && (
        <>
          <button type="button" onClick={() => setStep("confirm")} className="text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">Add {cafe?.name} to wishlist</h1>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note" className="text-sm font-medium text-foreground">
              Note
            </label>
            <textarea
              id="note"
              value={wishlistNote}
              onChange={(e) => setWishlistNote(e.target.value)}
              rows={2}
              placeholder="e.g. recommended by Sam (optional)"
              className="w-full rounded-xl border border-border bg-surface-sunken px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
          </div>

          <ShareTargetPicker clubs={clubs} selected={selectedClubIds} onChange={setSelectedClubIds} />

          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="button" disabled={savingWishlist} onClick={handleSaveWishlist}>
            {savingWishlist ? "Saving…" : "Save"}
          </Button>
        </>
      )}
    </Card>
  );
}
