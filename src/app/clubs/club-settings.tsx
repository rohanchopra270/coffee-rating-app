"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { deleteClub, renameClub } from "./actions";

// SubmitButton's variants (primary/secondary) don't cover a destructive
// action — this mirrors its same useFormStatus-disables-while-pending
// behavior with the rust/danger styling edit-entry-form.tsx uses for
// deleting an entry, instead of fighting Button's fixed variant classes.
function DeleteSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="flex-1 rounded-full bg-rust px-5 py-2.5 text-sm font-medium text-background disabled:opacity-60"
    >
      {pending ? "Deleting…" : "Yes, delete"}
    </button>
  );
}

// Owner-only inline rename: a plain span with an "Edit" toggle rather than
// making the name itself double as a button, so it stays obviously
// read-only for the far more common case (viewing, not renaming). Submits
// through the real renameClub server action (SubmitButton disables itself
// while in flight, same reasoning as club creation — see that component's
// own comment on the duplicate-club bug this pattern already fixed once).
// A successful submit redirects and re-renders the page, which resets
// `editing` to false for free; only the cancel path needs to do it by hand.
export function RenameClubForm({ clubId, name }: { clubId: string; name: string }) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">{name}</span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-xs text-muted underline underline-offset-2"
        >
          Edit
        </button>
      </div>
    );
  }

  return (
    <form action={renameClub} className="flex items-center gap-2">
      <input type="hidden" name="club_id" value={clubId} />
      <Input name="name" defaultValue={name} required className="py-1.5 text-sm" autoFocus />
      <SubmitButton pendingLabel="Saving…" className="px-3 py-1.5 text-xs">
        Save
      </SubmitButton>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="text-xs text-muted underline underline-offset-2"
      >
        Cancel
      </button>
    </form>
  );
}

// Same two-step confirm as deleting an entry (edit-entry-form.tsx) — a
// destructive action gets a second, explicit tap rather than a browser
// confirm() dialog, so it reads consistently with the rest of the app.
export function DeleteClubButton({ clubId, name }: { clubId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs font-medium text-rust underline underline-offset-2"
      >
        Delete club
      </button>
    );
  }

  return (
    <form action={deleteClub} className="flex flex-col gap-2">
      <input type="hidden" name="club_id" value={clubId} />
      <p className="text-sm text-foreground">
        Delete &ldquo;{name}&rdquo;? Every member loses access and all its shared coffees/wishlist items are
        un-shared. Nobody&apos;s own entries are deleted. This can&apos;t be undone.
      </p>
      <div className="flex gap-2">
        <DeleteSubmitButton />
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-full border border-foreground px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-sunken"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
