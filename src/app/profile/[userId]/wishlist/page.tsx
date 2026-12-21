import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getMemberActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { WishlistFeedItem } from "@/app/feed/feed-item";

export default async function MemberWishlistPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && user.id === userId) redirect("/profile/wishlist");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) notFound();

  // See getMemberActivity in coffee-data.ts — RLS already scopes this to
  // exactly what's mutually shared with the viewer.
  const { wishlist } = await getMemberActivity(supabase, userId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <div className="flex flex-col gap-1 border-b border-border p-4">
        <Link href={`/profile/${userId}`} className="text-xs text-muted underline">
          Back to profile
        </Link>
        <h1 className="text-lg font-semibold text-foreground">{profile.display_name}&apos;s wishlist</h1>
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
