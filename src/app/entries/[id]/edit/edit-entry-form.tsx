"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RatingDial } from "@/components/rating-dial";
import { ShareTargetPicker } from "@/components/share-target-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useSubmitOnce } from "@/lib/use-submit-once";
import { upsertCafe } from "../../new/actions";
import { CafeFinder, type CafeCandidate, useCafeFinder } from "../../new/cafe-finder";
import { deleteEntry, updateEntry } from "../actions";

type ClubOption = { id: string; name: string };

type EditableEntry = {
  id: string;
  cafeId: string | null;
  cafeName: string;
  cafePoint: [number, number] | null;
  entryType: "coffee" | "pastry";
  itemName: string;
  rating: number;
  comment: string | null;
  photoPath: string | null;
  photoUrl: string | null;
  loggedDate: string;
  clubIds: string[];
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function EditEntryForm({ clubs, entry }: { clubs: ClubOption[]; entry: EditableEntry }) {
  const router = useRouter();
  const [entryType, setEntryType] = useState(entry.entryType);
  const [itemName, setItemName] = useState(entry.itemName);
  const [rating, setRating] = useState(entry.rating);
  const [comment, setComment] = useState(entry.comment ?? "");
  const [loggedDate, setLoggedDate] = useState(entry.loggedDate);
  const [selectedClubIds, setSelectedClubIds] = useState<string[]>(entry.clubIds);

  // Three photo states: keep the existing one, replace it with a new file,
  // or clear it. `photoPath === null` with no new file means "remove".
  const [photoPath, setPhotoPath] = useState<string | null>(entry.photoPath);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(entry.photoUrl);

  // null = staying at the current cafe. Saved with everything else, so nothing
  // is created or moved if the user backs out.
  const [newCafe, setNewCafe] = useState<CafeCandidate | null>(null);
  const [choosingCafe, setChoosingCafe] = useState(false);
  const finder = useCafeFinder(choosingCafe);

  const [error, setError] = useState<string | null>(null);
  // Save and delete share one guard: both end in a navigation away from
  // this form, and neither should be startable while the other is running.
  const { busy: saving, submit: submitSave } = useSubmitOnce();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handlePhotoChange = (file: File | null) => {
    setPhotoFile(file);
    setPhotoPreview((prev) => {
      // Only revoke URLs this component created — the initial preview is a
      // Supabase signed URL, not an object URL, and revoking it is a no-op
      // but blob: ones must be released.
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
    if (!file) setPhotoPath(null);
  };

  const handleSave = () => {
    // Checked before the guard locks: a failure here never reached the
    // network, so flashing the button through "Saving…" would be a lie.
    if (!itemName.trim()) {
      setError("Item name is required.");
      return;
    }
    if (newCafe && !newCafe.name.trim()) {
      setError("Give the new location a cafe name.");
      return;
    }
    setError(null);

    return submitSave(async () => {
      let nextPhotoPath = photoPath;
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
          nextPhotoPath = path;
        }
      }

      let cafeId = newCafe?.id;
      if (newCafe && !cafeId) {
        const saved = await upsertCafe({
          mode: "new",
          name: newCafe.name.trim(),
          lat: newCafe.lat,
          lng: newCafe.lng,
          address: newCafe.address,
          source: newCafe.source === "manual" ? "manual" : "search",
        });
        if ("error" in saved) {
          setError(saved.error);
          return false;
        }
        cafeId = saved.cafe.id;
      }

      const result = await updateEntry({
        entryId: entry.id,
        clubIds: selectedClubIds,
        entryType,
        itemName: itemName.trim(),
        rating,
        comment: comment.trim() || null,
        photoPath: nextPhotoPath,
        loggedDate,
        cafeId,
      });

      if ("error" in result) {
        setError(result.error);
        return false;
      }
      const destination = cafeId ?? entry.cafeId;
      router.push(destination ? `/cafes/${destination}` : "/");
      router.refresh();
      return true;
    });
  };

  const handleDelete = () =>
    submitSave(async () => {
      setError(null);
      const result = await deleteEntry({ entryId: entry.id, photoPath: entry.photoPath });
      if ("error" in result) {
        setError(result.error);
        return false;
      }
      // Back to the map rather than the cafe page: with this entry gone the
      // cafe may now have nothing on it at all.
      router.push("/");
      router.refresh();
      return true;
    });

  return (
    <Card className="flex flex-col gap-4">
      <button type="button" onClick={() => router.back()} className="self-start text-xs text-muted underline">
        Back
      </button>
      <h1 className="text-lg font-semibold text-foreground">Edit entry</h1>

      <section aria-label="Location" className="flex flex-col gap-2">
        <span className="text-sm font-medium text-foreground">Location</span>
        {choosingCafe ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-border p-3">
            <CafeFinder
              finder={finder}
              pinStart={entry.cafePoint ?? undefined}
              onPick={(picked) => {
                setNewCafe(picked);
                setChoosingCafe(false);
                setError(null);
              }}
            />
            <button
              type="button"
              onClick={() => setChoosingCafe(false)}
              className="self-start py-1 text-xs text-muted underline underline-offset-2"
            >
              Keep current location
            </button>
          </div>
        ) : (
          <>
            {newCafe && !newCafe.id ? (
              <Input
                aria-label="Cafe name"
                placeholder="Cafe name"
                value={newCafe.name}
                onChange={(e) => setNewCafe({ ...newCafe, name: e.target.value })}
              />
            ) : (
              <p className="text-sm text-foreground">{newCafe?.name ?? entry.cafeName}</p>
            )}
            {newCafe && (
              <p className="text-xs text-muted">
                {newCafe.address ?? (newCafe.source === "manual" ? "Dropped pin" : "Already on the map")}. Moves
                from {entry.cafeName} when you save.
              </p>
            )}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setChoosingCafe(true)}
                className="py-1 text-sm font-medium text-foreground underline underline-offset-2"
              >
                Change location
              </button>
              {newCafe && (
                <button
                  type="button"
                  onClick={() => setNewCafe(null)}
                  className="py-1 text-sm text-muted underline underline-offset-2"
                >
                  Undo
                </button>
              )}
            </div>
          </>
        )}
      </section>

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
        <label htmlFor="edit-item-name" className="text-sm font-medium text-foreground">
          Item name
        </label>
        <Input id="edit-item-name" value={itemName} onChange={(e) => setItemName(e.target.value)} required />
      </div>

      <RatingDial value={rating} onChange={setRating} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-logged-date" className="text-sm font-medium text-foreground">
          Date
        </label>
        <Input
          id="edit-logged-date"
          type="date"
          max={todayISO()}
          value={loggedDate}
          onChange={(e) => setLoggedDate(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-comment" className="text-sm font-medium text-foreground">
          Tasting notes
        </label>
        <textarea
          id="edit-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-border bg-surface-sunken px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-foreground/20"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-foreground">Photo</span>
        <div className="flex gap-2">
          <label
            htmlFor="edit-photo-camera"
            className="flex-1 cursor-pointer rounded-xl bg-surface-sunken px-4 py-2.5 text-center text-sm font-medium text-foreground"
          >
            Take photo
          </label>
          <input
            id="edit-photo-camera"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <label
            htmlFor="edit-photo-library"
            className="flex-1 cursor-pointer rounded-xl bg-surface-sunken px-4 py-2.5 text-center text-sm font-medium text-foreground"
          >
            Upload photo
          </label>
          <input
            id="edit-photo-library"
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

      <ShareTargetPicker clubs={clubs} selected={selectedClubIds} onChange={setSelectedClubIds} />

      {error && <p className="text-sm text-rust">{error}</p>}

      <Button type="button" disabled={saving || choosingCafe} onClick={handleSave}>
        {saving ? "Saving…" : "Save changes"}
      </Button>

      <div className="border-t border-border pt-4">
        {confirmingDelete ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-foreground">
              Delete this entry? Its photo and any club shares go with it. This can&apos;t be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="flex-1 rounded-xl bg-rust px-4 py-2.5 text-sm font-medium text-background disabled:opacity-60"
              >
                {saving ? "Deleting…" : "Yes, delete"}
              </button>
              <Button type="button" variant="secondary" onClick={() => setConfirmingDelete(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="text-sm font-medium text-rust underline underline-offset-2"
          >
            Delete this entry
          </button>
        )}
      </div>
    </Card>
  );
}
