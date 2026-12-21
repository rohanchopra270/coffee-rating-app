import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getFilteredActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { WishlistFeedItem } from "@/app/feed/feed-item";

export default async function ClubWishlistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // See entries/page.tsx — member-only readability doubles as the guard.
  const { data: club } = await supabase.from("clubs").select("id, name").eq("id", id).maybeSingle();
  if (!club) notFound();

  const { wishlist } = await getFilteredActivity(supabase, user!.id, {
    club: id,
    minRating: 1,
    maxRating: 10,
    type: "all",
    period: { kind: "all" },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <div className="flex flex-col gap-1 border-b border-border p-4">
        <Link href="/clubs" className="text-xs text-muted underline">
          Back to clubs
        </Link>
        <h1 className="text-lg font-semibold text-foreground">Wishlist for {club.name}</h1>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {wishlist.length === 0 && <p className="p-6 text-center text-sm text-muted">Nothing on the wishlist yet. Surely you&apos;ve heard rumours?</p>}
        <ul className="flex flex-col divide-y divide-border">
          {wishlist.map((item) => (
            <WishlistFeedItem key={item.id} item={item} />
          ))}
        </ul>
      </div>
    </div>
  );
}
