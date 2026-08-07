import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import { MapView } from "./map/map-view-loader";
import type { CafeBean, ClubOption, EntrySummary, WishlistSummary } from "./map/types";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{
    club?: string;
    minRating?: string;
    maxRating?: string;
    type?: string;
    saved?: string;
  }>;
}) {
  const params = await searchParams;
  const club = params.club ?? "all";
  const minRating = Number(params.minRating ?? 1);
  const maxRating = Number(params.maxRating ?? 10);
  const type = (params.type ?? "all") as "all" | "coffee" | "pastry";
  const justSaved = params.saved === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: membershipRows } = await supabase
    .from("club_members")
    .select("clubs(id, name)")
    .eq("user_id", user!.id)
    .order("joined_at", { ascending: true });

  const clubs: ClubOption[] = (membershipRows ?? [])
    .map((m) => m.clubs)
    .filter((c): c is ClubOption => c !== null);

  let entriesQuery = supabase
    .from("entries")
    .select(
      "id, club_id, entry_type, item_name, rating, comment, photo_url, logged_date, user_id, cafes(id, name, lat, lng)",
    )
    .gte("rating", minRating)
    .lte("rating", maxRating);
  if (club !== "all") entriesQuery = entriesQuery.eq("club_id", club);
  if (type !== "all") entriesQuery = entriesQuery.eq("entry_type", type);
  const { data: entryRows } = await entriesQuery;

  let wishlistQuery = supabase
    .from("wishlist_items")
    .select("id, club_id, note, user_id, cafes(id, name, lat, lng)");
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
    ? await supabase.from("profiles").select("id, display_name").in("id", authorIds)
    : { data: [] };
  const authorNames = new Map((authorRows ?? []).map((p) => [p.id, p.display_name]));

  const beans = new Map<string, CafeBean>();

  const getBean = (cafe: { id: string; name: string; lat: number; lng: number }) => {
    let bean = beans.get(cafe.id);
    if (!bean) {
      bean = { cafeId: cafe.id, name: cafe.name, lat: cafe.lat, lng: cafe.lng, entries: [], wishlist: [], avgRating: null };
      beans.set(cafe.id, bean);
    }
    return bean;
  };

  const photoPaths = entries.map((e) => e.photo_url).filter((p): p is string => p !== null);
  const { data: signedUrls } = photoPaths.length
    ? await supabase.storage.from("entry-photos").createSignedUrls(photoPaths, 3600)
    : { data: [] };
  const photoUrlByPath = new Map(
    ((signedUrls ?? []) as { path: string | null; signedUrl: string }[])
      .filter((s) => s.path !== null)
      .map((s) => [s.path as string, s.signedUrl]),
  );

  // cafe_id/club_id/rating/entry_type are all nullable at the DB level, so a
  // row missing any of them can't be placed on the map — skip rather than
  // render a bean with a bogus rating.
  for (const row of entries) {
    if (!row.cafes || row.club_id === null || row.rating === null) continue;
    const bean = getBean(row.cafes);
    bean.entries.push({
      id: row.id,
      clubId: row.club_id,
      entryType: row.entry_type === "pastry" ? "pastry" : "coffee",
      itemName: row.item_name,
      rating: row.rating,
      comment: row.comment,
      photoUrl: row.photo_url ? (photoUrlByPath.get(row.photo_url) ?? null) : null,
      loggedDate: row.logged_date,
      authorName: (row.user_id && authorNames.get(row.user_id)) || "Unknown",
    } satisfies EntrySummary);
  }

  for (const row of wishlistItems) {
    if (!row.cafes || row.club_id === null) continue;
    const bean = getBean(row.cafes);
    bean.wishlist.push({
      id: row.id,
      clubId: row.club_id,
      note: row.note,
      authorName: (row.user_id && authorNames.get(row.user_id)) || "Unknown",
    } satisfies WishlistSummary);
  }

  for (const bean of beans.values()) {
    bean.entries.sort((a, b) => b.rating - a.rating);
    bean.avgRating = bean.entries.length
      ? bean.entries.reduce((sum, e) => sum + e.rating, 0) / bean.entries.length
      : null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("home_city")
    .eq("id", user!.id)
    .maybeSingle();

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
        <span className="font-semibold text-foreground">Coffee Grindr</span>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/clubs" className="text-foreground underline-offset-2 hover:underline">
            Clubs
          </Link>
          <form action={signOut}>
            <button type="submit" className="text-muted underline-offset-2 hover:underline">
              Sign out
            </button>
          </form>
        </nav>
      </header>

      <MapView
        beans={Array.from(beans.values())}
        clubs={clubs}
        homeCity={profile?.home_city ?? null}
        filters={{ club, minRating, maxRating, type }}
        justSaved={justSaved}
      />
    </div>
  );
}
