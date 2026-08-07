"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RatingDial } from "@/components/rating-dial";
import { createClient } from "@/lib/supabase/client";
import { createEntry, createWishlistItem, upsertCafe } from "./actions";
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
  defaultClubId,
  initialCafe,
}: {
  clubs: ClubOption[];
  defaultClubId: string | null;
  initialCafe?: InitialCafe | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialCafe ? "confirm" : "find");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // find
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [existingResults, setExistingResults] = useState<ExistingCafe[]>([]);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [showPinPicker, setShowPinPicker] = useState(false);

  // confirm
  const [candidate, setCandidate] = useState<Candidate | null>(
    initialCafe
      ? {
          source: "existing",
          id: initialCafe.id,
          name: initialCafe.name,
          lat: initialCafe.lat,
          lng: initialCafe.lng,
          address: initialCafe.address,
        }
      : null,
  );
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

  const [clubId, setClubId] = useState(defaultClubId ?? clubs[0]?.id ?? "");

  if (clubs.length === 0) {
    return (
      <Card className="text-center">
        <h1 className="text-lg font-semibold text-foreground">No club yet</h1>
        <p className="mt-2 text-sm text-muted">
          You need to be in a Coffee Club before logging a coffee.
        </p>
        <Link href="/clubs" className="mt-4 inline-block text-sm text-foreground underline underline-offset-2">
          Create or join a club
        </Link>
      </Card>
    );
  }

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
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSaveEntry = async () => {
    if (!cafe) return;
    if (!itemName.trim()) {
      setError("Item name is required.");
      return;
    }
    setSaving(true);
    setError(null);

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
          setSaving(false);
          setError(uploadError.message);
          return;
        }
        photoPath = path;
      }
    }

    const result = await createEntry({
      cafeId: cafe.id,
      clubId,
      entryType,
      itemName: itemName.trim(),
      rating,
      comment: comment.trim() || null,
      photoPath,
      loggedDate,
    });

    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.push("/?saved=1");
  };

  const handleSaveWishlist = async () => {
    if (!cafe) return;
    setSaving(true);
    setError(null);
    const result = await createWishlistItem({ cafeId: cafe.id, clubId, note: wishlistNote.trim() || null });
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.push("/?saved=1");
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
          <div className="flex flex-col gap-1.5">
            <label htmlFor="photo" className="text-sm font-medium text-foreground">
              Photo
            </label>
            <input
              id="photo"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
              className="text-sm text-muted"
            />
            {photoPreview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoPreview} alt="Preview" className="mt-2 h-40 w-full rounded-xl object-cover" />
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

          {clubs.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="club" className="text-sm font-medium text-foreground">
                Club
              </label>
              <select
                id="club"
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-sunken px-4 py-2.5 text-sm text-foreground"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="button" disabled={saving} onClick={handleSaveEntry}>
            {saving ? "Saving…" : "Save"}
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

          {clubs.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="wishlist-club" className="text-sm font-medium text-foreground">
                Club
              </label>
              <select
                id="wishlist-club"
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-sunken px-4 py-2.5 text-sm text-foreground"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="button" disabled={saving} onClick={handleSaveWishlist}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </>
      )}
    </Card>
  );
}
