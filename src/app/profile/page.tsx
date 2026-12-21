import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { Card } from "@/components/ui/card";
import { TabBar } from "@/components/tab-bar";
import { getUserClubs } from "@/lib/coffee-data";
import { ratingColor } from "@/lib/rating-color";
import { createClient } from "@/lib/supabase/server";
import { PasswordResetButton } from "./password-reset-button";
import { ProfileEditForm } from "./profile-edit-form";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, home_city, bio, go_to_order")
    .eq("id", user!.id)
    .single();

  // Always the user's full unfiltered total, per spec #home — not affected
  // by the Map/Feed filter state.
  const { data: ownEntries } = await supabase.from("entries").select("id, cafe_id").eq("user_id", user!.id);
  const cafesLoggedCount = new Set((ownEntries ?? []).map((e) => e.cafe_id)).size;

  const { count: wishlistCount } = await supabase
    .from("wishlist_items")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user!.id);

  const { data: recentRows } = await supabase
    .from("entries")
    .select("id, item_name, entry_type, rating, photo_url, logged_date, cafes(name)")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(5);

  const recentEntries = (recentRows ?? []).filter((e) => e.rating !== null);
  const photoPaths = recentEntries.map((e) => e.photo_url).filter((p): p is string => p !== null);
  const { data: signedUrls } = photoPaths.length
    ? await supabase.storage.from("entry-photos").createSignedUrls(photoPaths, 3600)
    : { data: [] };
  const photoUrlByPath = new Map(
    (signedUrls ?? []).filter((s) => s.path !== null).map((s) => [s.path as string, s.signedUrl]),
  );

  const clubs = await getUserClubs(supabase, user!.id);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full min-h-0 max-w-2xl flex-1 flex-col gap-8 overflow-y-auto p-4">
        <div className="flex items-center gap-4">
          <Avatar
            userId={user!.id}
            name={profile?.display_name ?? "?"}
            avatarUrl={profile?.avatar_url}
            size={56}
          />
          <div>
            <p className="text-lg font-semibold text-foreground">{profile?.display_name}</p>
            {profile?.bio && <p className="text-sm text-muted">{profile.bio}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Same chronological, feed-styled list Map/Feed/Clubs already
              use — these tiles are the personal equivalent of a club's
              "coffees logged" / "on wishlist" links. */}
          <Link href="/profile/entries" className="rounded-2xl bg-surface-sunken p-4 text-center hover:bg-border">
            <p className="text-2xl font-semibold text-foreground">{cafesLoggedCount}</p>
            <p className="text-xs text-muted">cafes logged</p>
          </Link>
          <Link href="/profile/wishlist" className="rounded-2xl bg-surface-sunken p-4 text-center hover:bg-border">
            <p className="text-2xl font-semibold text-foreground">{wishlistCount ?? 0}</p>
            <p className="text-xs text-muted">on wishlist</p>
          </Link>
        </div>

        {profile?.go_to_order && (
          <div className="rounded-2xl bg-surface-sunken px-4 py-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Go-to order</p>
            <p className="mt-1 text-sm font-medium text-foreground">{profile.go_to_order}</p>
          </div>
        )}

        {recentEntries.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Recent entries</h2>
            {recentEntries.map((e) => {
              const photoUrl = e.photo_url ? photoUrlByPath.get(e.photo_url) : null;
              return (
                <div key={e.id} className="flex items-center gap-3">
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoUrl} alt={e.item_name} className="h-10 w-10 flex-shrink-0 rounded-lg object-cover" />
                  ) : (
                    e.rating !== null && (
                      <div
                        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-xs font-bold text-background"
                        style={{ background: ratingColor(e.rating) }}
                      >
                        {e.rating}
                      </div>
                    )
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">{e.item_name}</p>
                    <p className="truncate text-xs text-muted">
                      {e.cafes?.name} · {e.logged_date}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Clubs</h2>
          <div className="flex flex-wrap gap-1.5">
            {clubs.map((c) => (
              <span key={c.id} className="rounded-full bg-surface-sunken px-3 py-1 text-xs text-foreground">
                {c.name}
              </span>
            ))}
          </div>
          <Link href="/clubs" className="text-sm text-foreground underline underline-offset-2">
            Manage clubs
          </Link>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Edit profile</h2>
          <Card>
            <ProfileEditForm
              userId={user!.id}
              initial={{
                displayName: profile?.display_name ?? "",
                homeCity: profile?.home_city ?? null,
                bio: profile?.bio ?? null,
                goToOrder: profile?.go_to_order ?? null,
                avatarUrl: profile?.avatar_url ?? null,
              }}
            />
          </Card>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Settings</h2>
          <Card className="flex flex-col gap-4">
            {user!.is_anonymous ? (
              <p className="text-sm text-muted">
                You&apos;re in the demo. Sign out to create an account of your own.
              </p>
            ) : (
              <>
                <div>
                  <p className="text-xs text-muted">Email</p>
                  <p className="text-sm text-foreground">{user!.email}</p>
                </div>
                <PasswordResetButton />
              </>
            )}
          </Card>
        </section>
      </main>
      <TabBar />
    </div>
  );
}
