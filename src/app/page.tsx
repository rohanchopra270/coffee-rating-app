import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import { MapView } from "./map/map-view-loader";
import type { CafeBean, ClubOption, EntrySummary, WishlistSummary } from "./map/types";

type EntryRow = {
  id: string;
  club_id: string;
  entry_type: "coffee" | "pastry";
  item_name: string;
  rating: number;
  comment: string | null;
  photo_url: string | null;
  logged_date: string;
  user_id: string;
  cafes: { id: string; name: string; lat: number; lng: number } | null;
};

type WishlistRow = {
  id: string;
  club_id: string;
  note: string | null;
  user_id: string;
  cafes: { id: string; name: string; lat: number; lng: number } | null;
};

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

  const clubs: ClubOption[] = ((membershipRows ?? []) as unknown as { clubs: ClubOption | null }[])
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

  const entries = (entryRows ?? []) as unknown as EntryRow[];
  const wishlistItems = (wishlistRows ?? []) as unknown as WishlistRow[];

  const authorIds = Array.from(
    new Set([...entries.map((e) => e.user_id), ...wishlistItems.map((w) => w.user_id)]),
  );
  const { data: authorRows } = authorIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", authorIds)
    : { data: [] };
  const authorNames = new Map(
    ((authorRows ?? []) as { id: string; display_name: string }[]).map((p) => [
      p.id,
      p.display_name,
    ]),
  );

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

  for (const row of entries) {
    if (!row.cafes) continue;
    const bean = getBean(row.cafes);
    const entry: EntrySummary = {
      id: row.id,
      clubId: row.club_id,
      entryType: row.entry_type,
      itemName: row.item_name,
      rating: row.rating,
      comment: row.comment,
      photoUrl: row.photo_url ? (photoUrlByPath.get(row.photo_url) ?? null) : null,
      loggedDate: row.logged_date,
      authorName: authorNames.get(row.user_id) ?? "Unknown",
    };
    bean.entries.push(entry);
  }

  for (const row of wishlistItems) {
    if (!row.cafes) continue;
    const bean = getBean(row.cafes);
    const item: WishlistSummary = {
      id: row.id,
      clubId: row.club_id,
      note: row.note,
      authorName: authorNames.get(row.user_id) ?? "Unknown",
    };
    bean.wishlist.push(item);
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
