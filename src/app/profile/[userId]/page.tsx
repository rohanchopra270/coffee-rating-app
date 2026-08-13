import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { createClient } from "@/lib/supabase/server";

// Read-only view of another member's profile — where a club's member chips
// link to. profiles is globally readable (profiles_select_authenticated),
// not club-scoped, so name/avatar/bio/go-to order/home city are shown
// unconditionally. Their activity is different: "coffees logged"/"on
// wishlist" only ever reflect what entries/wishlist_items RLS already lets
// the viewer see (the member's own My Map entries, unshared with any club
// the viewer belongs to, are invisible here exactly as they are everywhere
// else) — see getMemberActivity in coffee-data.ts for why that needs no
// separate check of its own.
export default async function MemberProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Your own editable profile already lives at /profile — send you there
  // instead of this read-only view of yourself.
  if (user && user.id === userId) redirect("/profile");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, bio, go_to_order, home_city")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) notFound();

  // Lightweight counts rather than the fully-mapped getMemberActivity used
  // by the /entries and /wishlist drill-in pages — this page only needs the
  // numbers, not signed photo URLs and club lists for every row.
  const { data: entryRows } = await supabase.from("entries").select("id").eq("user_id", userId);
  const entryCount = entryRows?.length ?? 0;

  const { count: wishlistCount } = await supabase
    .from("wishlist_items")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full min-h-0 max-w-2xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        <Link href="/clubs" className="text-xs text-muted underline">
          Back to clubs
        </Link>

        <div className="flex items-center gap-4">
          <Avatar userId={userId} name={profile.display_name} avatarUrl={profile.avatar_url} size={56} />
          <div>
            <p className="text-lg font-semibold text-foreground">{profile.display_name}</p>
            {profile.home_city && <p className="text-sm text-muted">{profile.home_city}</p>}
          </div>
        </div>

        {profile.bio && <p className="text-sm text-foreground">{profile.bio}</p>}

        <div className="grid grid-cols-2 gap-3">
          {/* Same chronological, feed-styled list used everywhere else this
              pattern appears (own profile, club cards) — just scoped by RLS
              to whatever's mutually shared with the viewer instead of "mine"
              or "this club". */}
          <Link
            href={`/profile/${userId}/entries`}
            className="rounded-2xl bg-surface-sunken p-4 text-center hover:bg-border"
          >
            <p className="text-2xl font-semibold text-foreground">{entryCount}</p>
            <p className="text-xs text-muted">coffees logged</p>
          </Link>
          <Link
            href={`/profile/${userId}/wishlist`}
            className="rounded-2xl bg-surface-sunken p-4 text-center hover:bg-border"
          >
            <p className="text-2xl font-semibold text-foreground">{wishlistCount ?? 0}</p>
            <p className="text-xs text-muted">on wishlist</p>
          </Link>
        </div>

        {profile.go_to_order && (
          <div className="rounded-2xl bg-surface-sunken px-4 py-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Go-to order</p>
            <p className="mt-1 text-sm font-medium text-foreground">{profile.go_to_order}</p>
          </div>
        )}
      </main>
    </div>
  );
}
