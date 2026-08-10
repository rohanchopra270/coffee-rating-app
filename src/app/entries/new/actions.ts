"use server";

import { createClient } from "@/lib/supabase/server";

type CafeInput =
  | { mode: "existing"; id: string; name: string }
  | {
      mode: "new";
      name: string;
      lat: number;
      lng: number;
      address: string | null;
      source: "search" | "manual";
    };

type Cafe = { id: string; name: string; lat: number; lng: number };
type CafeResult = { error: string } | { cafe: Cafe };
type MutationResult = { error: string } | { ok: true };

export async function upsertCafe(input: CafeInput): Promise<CafeResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  if (input.mode === "existing") {
    const { data, error } = await supabase
      .from("cafes")
      .update({ name: input.name })
      .eq("id", input.id)
      .select("id, name, lat, lng")
      .single();
    if (error) return { error: error.message };
    return { cafe: data };
  }

  const { data, error } = await supabase
    .from("cafes")
    .insert({
      name: input.name,
      lat: input.lat,
      lng: input.lng,
      address: input.address,
      source: input.source,
      created_by: user.id,
    })
    .select("id, name, lat, lng")
    .single();
  if (error) return { error: error.message };
  return { cafe: data };
}

export async function createEntry(input: {
  cafeId: string;
  clubIds: string[];
  entryType: "coffee" | "pastry";
  itemName: string;
  rating: number;
  comment: string | null;
  photoPath: string | null;
  loggedDate: string;
}): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // create_entry inserts the entry and its entry_clubs share rows in one
  // transaction (an empty array shares to nobody — personal "My Map" only).
  // Two separate .insert() calls here could leave an entry with the wrong
  // shares (or none) if the second one failed.
  const { error } = await supabase.rpc("create_entry", {
    p_cafe_id: input.cafeId,
    p_entry_type: input.entryType,
    p_item_name: input.itemName,
    p_rating: input.rating,
    // Supabase's generated RPC arg types don't carry per-argument
    // nullability (there's no metadata source for it), so a nullable SQL
    // `text` param still comes out as `string` — these two really do
    // accept null over the wire.
    p_comment: input.comment as string,
    p_photo_url: input.photoPath as string,
    p_logged_date: input.loggedDate,
    p_club_ids: input.clubIds,
  });
  if (error) return { error: error.message };
  return { ok: true as const };
}

export async function createWishlistItem(input: {
  cafeId: string;
  clubIds: string[];
  note: string | null;
}): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase.rpc("create_wishlist_item", {
    p_cafe_id: input.cafeId,
    // See the comment in createEntry above — the generated arg type omits
    // nullability that the SQL signature actually has.
    p_note: input.note as string,
    p_club_ids: input.clubIds,
  });
  if (error) return { error: error.message };
  return { ok: true as const };
}
