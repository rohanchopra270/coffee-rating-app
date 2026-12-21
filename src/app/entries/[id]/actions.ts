"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type MutationResult = { error: string } | { ok: true };

export async function updateEntry(input: {
  entryId: string;
  clubIds: string[];
  entryType: "coffee" | "pastry";
  itemName: string;
  rating: number;
  comment: string | null;
  photoPath: string | null;
  loggedDate: string;
  /** Only when moving the entry to a different cafe. */
  cafeId?: string;
}): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: before } = await supabase
    .from("entries")
    .select("photo_url")
    .eq("id", input.entryId)
    .maybeSingle();

  // update_entry replaces the row's fields and its whole share set in one
  // transaction — passing an empty clubIds array unshares it back to My Map
  // only, rather than leaving the previous shares behind.
  const { error } = await supabase.rpc("update_entry", {
    p_entry_id: input.entryId,
    p_entry_type: input.entryType,
    p_item_name: input.itemName,
    p_rating: input.rating,
    // See createEntry in ../new/actions.ts — the generated RPC arg types
    // don't carry per-argument nullability, but these accept null.
    p_comment: input.comment as string,
    p_photo_url: input.photoPath as string,
    p_logged_date: input.loggedDate,
    p_club_ids: input.clubIds,
    ...(input.cafeId ? { p_cafe_id: input.cafeId } : {}),
  });
  if (error) return { error: error.message };

  // Removed or replaced: the old file goes too, once nothing points at it.
  // Best-effort, for the same reason as in deleteEntry below.
  if (before?.photo_url && before.photo_url !== input.photoPath) {
    await supabase.storage.from("entry-photos").remove([before.photo_url]);
  }

  revalidatePath("/");
  revalidatePath("/feed");
  return { ok: true as const };
}

export async function deleteEntry(input: {
  entryId: string;
  photoPath: string | null;
}): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // Row first, photo second. If the delete is refused (RLS: authors only)
  // we must not have already destroyed the photo of an entry that still
  // exists. entry_clubs rows go with it via ON DELETE CASCADE.
  const { error } = await supabase.from("entries").delete().eq("id", input.entryId);
  if (error) return { error: error.message };

  if (input.photoPath) {
    // Best-effort: a surviving storage object is orphaned clutter, not a
    // correctness problem, and the entry itself is already gone.
    await supabase.storage.from("entry-photos").remove([input.photoPath]);
  }

  revalidatePath("/");
  revalidatePath("/feed");
  return { ok: true as const };
}

export async function deleteWishlistItem(input: { itemId: string }): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase.from("wishlist_items").delete().eq("id", input.itemId);
  if (error) return { error: error.message };

  revalidatePath("/");
  revalidatePath("/feed");
  return { ok: true as const };
}
