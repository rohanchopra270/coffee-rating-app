"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RatingDial } from "@/components/rating-dial";
import { ShareTargetPicker } from "@/components/share-target-picker";
import type { SavedCafe } from "@/lib/nearby-cafes";
import { uploadPhoto } from "@/lib/upload-photo";
import { useSubmitOnce } from "@/lib/use-submit-once";
import { createEntry, createWishlistItem, upsertCafe } from "./actions";
import { CafeFinder, type CafeCandidate, useCafeFinder } from "./cafe-finder";

type ClubOption = { id: string; name: string };

type Step = "find" | "confirm" | "type-photo" | "rate" | "wishlist";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

type InitialCafe = SavedCafe;

export function EntryWizard({
  userId,
  clubs,
  initialCafe,
  droppedPin,
}: {
  userId: string;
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

  // confirm
  const [candidate, setCandidate] = useState<CafeCandidate | null>(() => {
    if (initialCafe) {
      return {
        source: "existing",
        id: initialCafe.id,
        name: initialCafe.name,
        lat: initialCafe.lat,
        lng: initialCafe.lng,
        address: initialCafe.address,
        createdBy: initialCafe.createdBy,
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

  // Only searches for nearby cafes once this step is actually showing, so
  // arriving pre-filled (initialCafe/droppedPin) never prompts for location.
  const finder = useCafeFinder(step === "find");

  const nameIsFixed = candidate?.source === "existing" && candidate.createdBy !== userId;

  const pickCafe = (picked: CafeCandidate) => {
    setCandidate(picked);
    setCafeName(picked.name);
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
        const uploaded = await uploadPhoto("entry-photos", photoFile);
        if ("error" in uploaded) {
          setError(uploaded.error);
          return false;
        }
        photoPath = uploaded.path;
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

          <CafeFinder finder={finder} onPick={pickCafe} />
        </>
      )}

      {step === "confirm" && candidate && (
        <>
          <button type="button" onClick={() => setStep("find")} className="self-start text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">Confirm cafe</h1>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cafe-name" className="text-sm font-medium text-foreground">
              Name
            </label>
            <Input
              id="cafe-name"
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              readOnly={nameIsFixed}
              className={nameIsFixed ? "text-muted" : ""}
              required
            />
            {nameIsFixed && (
              <p className="text-xs text-muted">Added by someone else, so only they can rename it.</p>
            )}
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
          <button type="button" onClick={() => setStep("confirm")} className="self-start text-xs text-muted underline">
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
          <button type="button" onClick={() => setStep("type-photo")} className="self-start text-xs text-muted underline">
            Back
          </button>
          <h1 className="text-lg font-semibold text-foreground">Score it</h1>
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
              Tasting notes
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
          <button type="button" onClick={() => setStep("confirm")} className="self-start text-xs text-muted underline">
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
