import { AppHeader } from "@/components/app-header";
import { TabBar } from "@/components/tab-bar";
import { getFilteredActivity, getUserClubs } from "@/lib/coffee-data";
import { parsePeriodParams } from "@/lib/period-filter";
import { createClient } from "@/lib/supabase/server";
import { FeedFilters } from "./feed-filters";
import { EntryFeedItem, WishlistFeedItem } from "./feed-item";

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{
    club?: string;
    minRating?: string;
    maxRating?: string;
    type?: string;
    period?: string;
    periodValue?: string;
  }>;
}) {
  const params = await searchParams;
  const filters = {
    // Mirrors the Map tab's default — spec #map/#feed "shares the same
    // filter state".
    club: params.club ?? "mine",
    minRating: Number(params.minRating ?? 1),
    maxRating: Number(params.maxRating ?? 10),
    type: (params.type ?? "all") as "all" | "coffee" | "pastry",
    period: parsePeriodParams(params),
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const clubs = await getUserClubs(supabase, user!.id);
  const { entries, wishlist } = await getFilteredActivity(supabase, user!.id, filters);

  type FeedRow =
    | { kind: "entry"; createdAt: string; key: string }
    | { kind: "wishlist"; createdAt: string; key: string };

  const order: FeedRow[] = [
    ...entries.map((e) => ({ kind: "entry" as const, createdAt: e.createdAt, key: e.id })),
    ...wishlist.map((w) => ({ kind: "wishlist" as const, createdAt: w.createdAt, key: w.id })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const entriesById = new Map(entries.map((e) => [e.id, e]));
  const wishlistById = new Map(wishlist.map((w) => [w.id, w]));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <FeedFilters clubs={clubs} filters={filters} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        {order.length === 0 && <p className="p-6 text-center text-sm text-muted">Nothing to savour yet.</p>}
        <ul className="flex flex-col divide-y divide-border">
          {order.map((row) => {
            if (row.kind === "entry") {
              const entry = entriesById.get(row.key);
              return entry ? <EntryFeedItem key={`e-${row.key}`} entry={entry} /> : null;
            }
            const item = wishlistById.get(row.key);
            return item ? <WishlistFeedItem key={`w-${row.key}`} item={item} /> : null;
          })}
        </ul>
      </div>

      <TabBar />
    </div>
  );
}
