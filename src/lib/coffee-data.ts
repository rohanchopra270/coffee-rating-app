import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { periodToDateRange, type PeriodFilter } from "@/lib/period-filter";

type Supabase = SupabaseClient<Database>;

export type ClubOption = { id: string; name: string };

export type EntryWithCafe = {
  id: string;
  clubId: string;
  clubName: string;
  entryType: "coffee" | "pastry";
  itemName: string;
  rating: number;
  comment: string | null;
  photoUrl: string | null;
  loggedDate: string;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  cafe: { id: string; name: string; lat: number; lng: number };
};

export type WishlistWithCafe = {
  id: string;
  clubId: string;
  clubName: string;
  note: string | null;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  cafe: { id: string; name: string; lat: number; lng: number };
};

export type ActivityFilters = {
  club: string;
  minRating: number;
  maxRating: number;
  type: "all" | "coffee" | "pastry";
  period: PeriodFilter;
};

export async function getUserClubs(supabase: Supabase, userId: string): Promise<ClubOption[]> {
  const { data } = await supabase
    .from("club_members")
    .select("clubs(id, name)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true });

  return (data ?? []).map((m) => m.clubs).filter((c): c is ClubOption => c !== null);
}

// Shared by Map and Feed so both read the exact same filtered activity —
// they're supposed to share filter state (spec #map, #feed), and having two
// copies of this query is exactly how that guarantee quietly rots.
export async function getFilteredActivity(
  supabase: Supabase,
  filters: ActivityFilters,
): Promise<{ entries: EntryWithCafe[]; wishlist: WishlistWithCafe[] }> {
  const { club, minRating, maxRating, type, period } = filters;
  // Wishlist items have no logged_date (spec #wishlist skips the date step
  // entirely), so the period filter applies to entries only — a wishlist
  // add stays visible in Feed regardless of the selected time period.
  const { from, to } = periodToDateRange(period);

  let entriesQuery = supabase
    .from("entries")
    .select(
      "id, club_id, entry_type, item_name, rating, comment, photo_url, logged_date, created_at, user_id, cafes(id, name, lat, lng), clubs(name)",
    )
    .gte("rating", minRating)
    .lte("rating", maxRating)
    .order("created_at", { ascending: false });
  if (club !== "all") entriesQuery = entriesQuery.eq("club_id", club);
  if (type !== "all") entriesQuery = entriesQuery.eq("entry_type", type);
  if (from) entriesQuery = entriesQuery.gte("logged_date", from);
  if (to) entriesQuery = entriesQuery.lte("logged_date", to);
  const { data: entryRows } = await entriesQuery;

  let wishlistQuery = supabase
    .from("wishlist_items")
    .select("id, club_id, note, created_at, user_id, cafes(id, name, lat, lng), clubs(name)")
    .order("created_at", { ascending: false });
  if (club !== "all") wishlistQuery = wishlistQuery.eq("club_id", club);
  const { data: wishlistRows } = await wishlistQuery;

  const entries = entryRows ?? [];
  const wishlistItems = wishlistRows ?? [];

  const authorIds = Array.from(
    new Set(
      [...entries.map((e) => e.user_id), ...wishlistItems.map((w) => w.user_id)].filter(
        (id): id is string => id !== null,
      ),
    ),
  );
  const { data: authorRows } = authorIds.length
    ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id", authorIds)
    : { data: [] };
  const authorsById = new Map((authorRows ?? []).map((p) => [p.id, p]));

  const photoPaths = entries.map((e) => e.photo_url).filter((p): p is string => p !== null);
  const { data: signedUrls } = photoPaths.length
    ? await supabase.storage.from("entry-photos").createSignedUrls(photoPaths, 3600)
    : { data: [] };
  const photoUrlByPath = new Map(
    (signedUrls ?? []).filter((s) => s.path !== null).map((s) => [s.path as string, s.signedUrl]),
  );

  // cafe_id/club_id/rating/entry_type/user_id are all nullable at the DB
  // level, so a row missing one can't be placed or attributed — skip it
  // rather than render a bean or feed item with bogus data.
  const mappedEntries: EntryWithCafe[] = [];
  for (const row of entries) {
    if (!row.cafes || !row.clubs || row.club_id === null || row.rating === null || row.user_id === null) {
      continue;
    }
    const author = authorsById.get(row.user_id);
    mappedEntries.push({
      id: row.id,
      clubId: row.club_id,
      clubName: row.clubs.name,
      entryType: row.entry_type === "pastry" ? "pastry" : "coffee",
      itemName: row.item_name,
      rating: row.rating,
      comment: row.comment,
      photoUrl: row.photo_url ? (photoUrlByPath.get(row.photo_url) ?? null) : null,
      loggedDate: row.logged_date,
      createdAt: row.created_at,
      authorId: row.user_id,
      authorName: author?.display_name ?? "Unknown",
      authorAvatarUrl: author?.avatar_url ?? null,
      cafe: row.cafes,
    });
  }

  const mappedWishlist: WishlistWithCafe[] = [];
  for (const row of wishlistItems) {
    if (!row.cafes || !row.clubs || row.club_id === null || row.user_id === null) continue;
    const author = authorsById.get(row.user_id);
    mappedWishlist.push({
      id: row.id,
      clubId: row.club_id,
      clubName: row.clubs.name,
      note: row.note,
      createdAt: row.created_at,
      authorId: row.user_id,
      authorName: author?.display_name ?? "Unknown",
      authorAvatarUrl: author?.avatar_url ?? null,
      cafe: row.cafes,
    });
  }

  return { entries: mappedEntries, wishlist: mappedWishlist };
}
