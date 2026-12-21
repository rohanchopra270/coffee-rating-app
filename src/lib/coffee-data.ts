import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { selectedClubIds } from "@/lib/club-selection";
import { periodToDateRange, type PeriodFilter } from "@/lib/period-filter";

type Supabase = SupabaseClient<Database>;

export type ClubOption = { id: string; name: string };

// An entry belongs to its author and is additionally visible to zero or
// more clubs (spec #schema "personal My Map + multi-club sharing").
// `clubs` is empty for a personal-only entry — never render that as "no
// club" without checking, since callers use emptiness to mean "My Map".
export type EntryWithCafe = {
  id: string;
  clubs: ClubOption[];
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
  clubs: ClubOption[];
  note: string | null;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  cafe: { id: string; name: string; lat: number; lng: number };
};

// club: "all" (union of every club I'm in) | "mine" (My Map — everything I
// personally logged, shared or not) | one or more club ids, comma-separated.
export type ActivityFilters = {
  club: string;
  minRating: number;
  maxRating: number;
  type: "all" | "coffee" | "pastry";
  period: PeriodFilter;
};

// Does a row with these club shares belong in the given club view?
//
// Pulled out as a pure function because the interesting case is the one that
// shipped broken: "all" used to drop rows with no shares, so anything logged
// with the default "My Map only" share target vanished from every view except
// My Map — including wishlist items, which are personal by default. Both
// "all" and "mine" are deliberately total here; only choosing clubs
// narrows, to rows shared with any of them. ("mine" is additionally narrowed to the author at query level.)
export function matchesClubFilter(sharedClubIds: string[], filter: string): boolean {
  if (filter === "all" || filter === "mine") return true;
  return selectedClubIds(filter).some((id) => sharedClubIds.includes(id));
}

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
  userId: string,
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
      "id, entry_type, item_name, rating, comment, photo_url, logged_date, created_at, user_id, cafes(id, name, lat, lng), entry_clubs(club_id, clubs(id, name))",
    )
    .gte("rating", minRating)
    .lte("rating", maxRating)
    .order("created_at", { ascending: false });
  if (type !== "all") entriesQuery = entriesQuery.eq("entry_type", type);
  if (from) entriesQuery = entriesQuery.gte("logged_date", from);
  if (to) entriesQuery = entriesQuery.lte("logged_date", to);
  // "mine" narrows at the query level (My Map is author-scoped, regardless
  // of share status). "all" and a specific club id both need the full
  // RLS-visible set — which clubs each row is shared to decides whether it
  // matches, so that filtering happens after mapping below instead.
  if (club === "mine") entriesQuery = entriesQuery.eq("user_id", userId);
  const { data: entryRows } = await entriesQuery;

  let wishlistQuery = supabase
    .from("wishlist_items")
    .select(
      "id, note, created_at, user_id, cafes(id, name, lat, lng), wishlist_item_clubs(club_id, clubs(id, name))",
    )
    .order("created_at", { ascending: false });
  if (club === "mine") wishlistQuery = wishlistQuery.eq("user_id", userId);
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

  // cafe_id/rating/entry_type/user_id are all nullable at the DB level, so
  // a row missing one can't be placed or attributed — skip it rather than
  // render a bean or feed item with bogus data.
  const mappedEntries: EntryWithCafe[] = [];
  for (const row of entries) {
    if (!row.cafes || row.rating === null || row.user_id === null) continue;
    const clubs = (row.entry_clubs ?? [])
      .map((ec) => ec.clubs)
      .filter((c): c is ClubOption => c !== null);
    if (!matchesClubFilter(clubs.map((c) => c.id), club)) continue;

    const author = authorsById.get(row.user_id);
    mappedEntries.push({
      id: row.id,
      clubs,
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
    if (!row.cafes || row.user_id === null) continue;
    const clubs = (row.wishlist_item_clubs ?? [])
      .map((wc) => wc.clubs)
      .filter((c): c is ClubOption => c !== null);
    if (!matchesClubFilter(clubs.map((c) => c.id), club)) continue;

    const author = authorsById.get(row.user_id);
    mappedWishlist.push({
      id: row.id,
      clubs,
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

// Everything a specific person has logged that the *caller* is entitled to
// see — for viewing a club member's activity from their profile.
//
// This never needs its own privacy check: entries/wishlist_items RLS already
// resolves to "the author, or a member of a club it's shared to" regardless
// of who's asking, so filtering by the subject's user_id under the caller's
// own session naturally returns exactly the mutually-visible subset — never
// their personal My Map entries, never anything shared only to a club the
// caller isn't in. If that ever changed, everything downstream of this
// function inherits the fix for free.
//
// Simpler than getFilteredActivity: one fixed author (so no per-row author
// lookup, no club-membership filter to apply — RLS already did that part),
// no rating/type/period filters. Matches "coffees logged"/"on wishlist"
// elsewhere in showing full unfiltered history, chronological.
export async function getMemberActivity(
  supabase: Supabase,
  memberUserId: string,
): Promise<{ entries: EntryWithCafe[]; wishlist: WishlistWithCafe[] }> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", memberUserId)
    .maybeSingle();
  const authorName = profile?.display_name ?? "Unknown";
  const authorAvatarUrl = profile?.avatar_url ?? null;

  const { data: entryRows } = await supabase
    .from("entries")
    .select(
      "id, entry_type, item_name, rating, comment, photo_url, logged_date, created_at, cafes(id, name, lat, lng), entry_clubs(clubs(id, name))",
    )
    .eq("user_id", memberUserId)
    .order("created_at", { ascending: false });

  const { data: wishlistRows } = await supabase
    .from("wishlist_items")
    .select("id, note, created_at, cafes(id, name, lat, lng), wishlist_item_clubs(clubs(id, name))")
    .eq("user_id", memberUserId)
    .order("created_at", { ascending: false });

  const entries = entryRows ?? [];
  const wishlistItems = wishlistRows ?? [];

  const photoPaths = entries.map((e) => e.photo_url).filter((p): p is string => p !== null);
  const { data: signedUrls } = photoPaths.length
    ? await supabase.storage.from("entry-photos").createSignedUrls(photoPaths, 3600)
    : { data: [] };
  const photoUrlByPath = new Map(
    (signedUrls ?? []).filter((s) => s.path !== null).map((s) => [s.path as string, s.signedUrl]),
  );

  const mappedEntries: EntryWithCafe[] = [];
  for (const row of entries) {
    if (!row.cafes || row.rating === null) continue;
    mappedEntries.push({
      id: row.id,
      clubs: (row.entry_clubs ?? []).map((ec) => ec.clubs).filter((c): c is ClubOption => c !== null),
      entryType: row.entry_type === "pastry" ? "pastry" : "coffee",
      itemName: row.item_name,
      rating: row.rating,
      comment: row.comment,
      photoUrl: row.photo_url ? (photoUrlByPath.get(row.photo_url) ?? null) : null,
      loggedDate: row.logged_date,
      createdAt: row.created_at,
      authorId: memberUserId,
      authorName,
      authorAvatarUrl,
      cafe: row.cafes,
    });
  }

  const mappedWishlist: WishlistWithCafe[] = [];
  for (const row of wishlistItems) {
    if (!row.cafes) continue;
    mappedWishlist.push({
      id: row.id,
      clubs: (row.wishlist_item_clubs ?? []).map((wc) => wc.clubs).filter((c): c is ClubOption => c !== null),
      note: row.note,
      createdAt: row.created_at,
      authorId: memberUserId,
      authorName,
      authorAvatarUrl,
      cafe: row.cafes,
    });
  }

  return { entries: mappedEntries, wishlist: mappedWishlist };
}
