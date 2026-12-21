import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { getFilteredActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { WishlistFeedItem } from "@/app/feed/feed-item";

export default async function MyWishlistPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { wishlist } = await getFilteredActivity(supabase, user!.id, {
    club: "mine",
    minRating: 1,
    maxRating: 10,
    type: "all",
    period: { kind: "all" },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <div className="flex flex-col gap-1 border-b border-border p-4">
        <Link href="/profile" className="text-xs text-muted underline">
          Back to profile
        </Link>
        <h1 className="text-lg font-semibold text-foreground">On my wishlist</h1>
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
