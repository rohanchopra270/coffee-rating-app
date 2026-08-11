"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteWishlistItem } from "@/app/entries/[id]/actions";

// Wishlist items have no edit form of their own — a note and its share
// targets are little enough that removing and re-adding is simpler than a
// dedicated screen. Deleting is the part that genuinely can't be done any
// other way, so that's what this offers.
export function DeleteWishlistButton({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const result = await deleteWishlistItem({ itemId });
    setBusy(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  };

  if (error) {
    return <span className="text-xs text-rust">{error}</span>;
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs font-medium text-rust underline underline-offset-2"
      >
        Remove
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={remove}
        className="text-xs font-medium text-rust underline underline-offset-2 disabled:opacity-60"
      >
        {busy ? "Removing…" : "Confirm"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-xs text-muted underline underline-offset-2"
      >
        Cancel
      </button>
    </span>
  );
}
