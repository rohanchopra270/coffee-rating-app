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
  clubId: string;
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

  const { error } = await supabase.from("entries").insert({
    cafe_id: input.cafeId,
    club_id: input.clubId,
    user_id: user.id,
    entry_type: input.entryType,
    item_name: input.itemName,
    rating: input.rating,
    comment: input.comment,
    photo_url: input.photoPath,
    logged_date: input.loggedDate,
  });
  if (error) return { error: error.message };
  return { ok: true as const };
}

export async function createWishlistItem(input: {
  cafeId: string;
  clubId: string;
  note: string | null;
}): Promise<MutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase.from("wishlist_items").insert({
    cafe_id: input.cafeId,
    club_id: input.clubId,
    user_id: user.id,
    note: input.note,
  });
  if (error) return { error: error.message };
  return { ok: true as const };
}
