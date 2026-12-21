"use server";

import { findDuplicateCafe } from "@/lib/cafe-dedupe";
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

// A cafe's name is shared by everyone, so only the person who added it can
// change it (the database enforces the same rule). Anyone else simply keeps
// the name it has.
async function reuseCafe(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  cafeId: string,
  name: string,
): Promise<CafeResult> {
  const { data, error } = await supabase
    .from("cafes")
    .select("id, name, lat, lng, created_by")
    .eq("id", cafeId)
    .single();
  if (error) return { error: error.message };
  const { created_by: createdBy, ...cafe } = data;
  if (createdBy !== userId || cafe.name === name) return { cafe };

  const { error: renameError } = await supabase.from("cafes").update({ name }).eq("id", cafeId);
  if (renameError) return { error: renameError.message };
  return { cafe: { ...cafe, name } };
}

export async function upsertCafe(input: CafeInput): Promise<CafeResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  if (input.mode === "existing") {
    return reuseCafe(supabase, user.id, input.id, input.name);
  }

  // Before inserting, check whether this place is already on the map.
  //
  // Picking the same search result twice used to create a second cafe row at
  // identical coordinates, so the two beans stacked exactly and the newer
  // rating was invisible — and the venue's average was split across two pins.
  // Reusing the existing row means one bean showing the true average with
  // every entry listed under it.
  //
  // The bounding box is a coarse pre-filter (~±111m of latitude, widened for
  // longitude convergence away from the equator); findDuplicateCafe does the
  // real distance-and-name test on the handful of rows it returns.
  const latPad = 0.001;
  const lngPad = latPad / Math.max(Math.cos((input.lat * Math.PI) / 180), 0.01);
  const { data: nearby } = await supabase
    .from("cafes")
    .select("id, name, lat, lng")
    .gte("lat", input.lat - latPad)
    .lte("lat", input.lat + latPad)
    .gte("lng", input.lng - lngPad)
    .lte("lng", input.lng + lngPad);

  const duplicate = findDuplicateCafe(nearby ?? [], {
    name: input.name,
    lat: input.lat,
    lng: input.lng,
  });

  if (duplicate) {
    return reuseCafe(supabase, user.id, duplicate.id, input.name);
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
