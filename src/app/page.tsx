import { AppHeader } from "@/components/app-header";
import { TabBar } from "@/components/tab-bar";
import { getFilteredActivity, getUserClubs } from "@/lib/coffee-data";
import { parsePeriodParams } from "@/lib/period-filter";
import { createClient } from "@/lib/supabase/server";
import { MapView } from "./map/map-view-loader";
import type { CafeBean } from "./map/types";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{
    club?: string;
    minRating?: string;
    maxRating?: string;
    type?: string;
    period?: string;
    periodValue?: string;
    saved?: string;
  }>;
}) {
  const params = await searchParams;
  const filters = {
    // My Map (the user's own entries, shared or not) is the opening view —
    // spec #map "My Map is the default, opening view of the Map tab".
    club: params.club ?? "mine",
    minRating: Number(params.minRating ?? 1),
    maxRating: Number(params.maxRating ?? 10),
    type: (params.type ?? "all") as "all" | "coffee" | "pastry",
    period: parsePeriodParams(params),
  };
  const justSaved = params.saved === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const clubs = await getUserClubs(supabase, user!.id);
  const { entries, wishlist } = await getFilteredActivity(supabase, user!.id, filters);

  const beans = new Map<string, CafeBean>();
  const getBean = (cafe: { id: string; name: string; lat: number; lng: number }) => {
    let bean = beans.get(cafe.id);
    if (!bean) {
      bean = { cafeId: cafe.id, name: cafe.name, lat: cafe.lat, lng: cafe.lng, entries: [], wishlist: [], avgRating: null };
      beans.set(cafe.id, bean);
    }
    return bean;
  };

  for (const e of entries) {
    getBean(e.cafe).entries.push({
      id: e.id,
      clubs: e.clubs,
      entryType: e.entryType,
      itemName: e.itemName,
      rating: e.rating,
      comment: e.comment,
      photoUrl: e.photoUrl,
      loggedDate: e.loggedDate,
      authorName: e.authorName,
    });
  }
  for (const w of wishlist) {
    getBean(w.cafe).wishlist.push({
      id: w.id,
      clubs: w.clubs,
      note: w.note,
      authorName: w.authorName,
    });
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
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />

      <MapView
        beans={Array.from(beans.values())}
        clubs={clubs}
        homeCity={profile?.home_city ?? null}
        filters={filters}
        justSaved={justSaved}
      />

      <TabBar />
    </div>
  );
}
