import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { ratingColor } from "@/lib/rating-color";
import { relativeTime } from "@/lib/relative-time";
import { createClient } from "@/lib/supabase/server";
import { DeleteWishlistButton } from "./wishlist-actions";

// Empty clubs = a personal-only entry, visible here only because the
// viewer is its author — show "My Map" rather than no attribution at all.
// A shared entry may carry several club pills at once (spec #map "My Map").
function ShareBadges({ clubs }: { clubs: { id: string; name: string }[] }) {
  if (clubs.length === 0) {
    return <span className="rounded-full bg-surface-sunken px-2 py-0.5">My Map</span>;
  }
  return (
    <>
      {clubs.map((c) => (
        <span key={c.id} className="rounded-full bg-surface-sunken px-2 py-0.5">
          {c.name}
        </span>
      ))}
    </>
  );
}

export default async function CafeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // RLS scopes both of these to the current user's own entries plus
  // whatever's been shared to a club they belong to, so a cafe with
  // personal or other-club entries just shows fewer of them here — it
  // never leaks someone else's personal My Map or another club's activity.
  const { data: cafe } = await supabase
    .from("cafes")
    .select("id, name, address, lat, lng")
    .eq("id", id)
    .maybeSingle();
  if (!cafe) notFound();

  const { data: entryRows } = await supabase
    .from("entries")
    .select(
      "id, entry_type, item_name, rating, comment, photo_url, logged_date, created_at, user_id, entry_clubs(clubs(id, name))",
    )
    .eq("cafe_id", id)
    .order("logged_date", { ascending: false });

  const { data: wishlistRows } = await supabase
    .from("wishlist_items")
    .select("id, note, created_at, user_id, wishlist_item_clubs(clubs(id, name))")
    .eq("cafe_id", id);

  const entries = (entryRows ?? []).filter((e) => e.rating !== null && e.user_id !== null);
  const wishlistItems = (wishlistRows ?? []).filter((w) => w.user_id !== null);

  const authorIds = Array.from(
    new Set(
      [...entries.map((e) => e.user_id), ...wishlistItems.map((w) => w.user_id)].filter(
        (x): x is string => x !== null,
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

  const ratedEntries = entries.filter((e): e is typeof e & { rating: number } => e.rating !== null);
  const avgRating = ratedEntries.length
    ? Math.round(ratedEntries.reduce((sum, e) => sum + e.rating, 0) / ratedEntries.length)
    : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full min-h-0 max-w-2xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        <div>
          <Link href="/" className="text-xs text-muted underline">
            Back to map
          </Link>
          <div className="mt-2 flex items-center justify-between gap-3">
            <h1 className="text-xl font-semibold text-foreground">{cafe.name}</h1>
            {avgRating !== null && (
              <span
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-background"
                style={{ background: ratingColor(avgRating) }}
              >
                {avgRating}
              </span>
            )}
          </div>
          {cafe.address && <p className="text-sm text-muted">{cafe.address}</p>}
        </div>

        <Link href={`/entries/new?cafeId=${cafe.id}`}>
          <Button type="button" className="w-full">
            Log a coffee here
          </Button>
        </Link>

        {entries.length === 0 && wishlistItems.length === 0 && (
          <p className="text-sm text-muted">No verdicts yet. Yours could be the first.</p>
        )}

        {entries.length > 0 && (
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Entries</h2>
            {entries.map((e) => {
              const author = e.user_id ? authorsById.get(e.user_id) : undefined;
              const photoUrl = e.photo_url ? (photoUrlByPath.get(e.photo_url) ?? null) : null;
              const clubs = (e.entry_clubs ?? [])
                .map((ec) => ec.clubs)
                .filter((c): c is { id: string; name: string } => c !== null);
              return (
                <div
                  key={e.id}
                  id={`entry-${e.id}`}
                  className="flex gap-3 rounded-2xl border border-border bg-surface p-4"
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoUrl} alt={e.item_name} className="h-14 w-14 flex-shrink-0 rounded-xl object-cover" />
                  ) : (
                    e.rating !== null && (
                      <div
                        className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl text-base font-bold text-background"
                        style={{ background: ratingColor(e.rating) }}
                      >
                        {e.rating}
                      </div>
                    )
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {e.item_name}
                        <span className="ml-1.5 text-xs font-normal capitalize text-muted">{e.entry_type}</span>
                      </p>
                      {e.rating !== null && (
                        <span
                          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-background"
                          style={{ background: ratingColor(e.rating) }}
                        >
                          {e.rating}
                        </span>
                      )}
                    </div>
                    {e.comment && <p className="mt-1 text-xs text-muted">{e.comment}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      {author && (
                        <Avatar
                          userId={e.user_id as string}
                          name={author.display_name}
                          avatarUrl={author.avatar_url}
                          size={16}
                        />
                      )}
                      <span>{author?.display_name ?? "Unknown"}</span>
                      <span>·</span>
                      <ShareBadges clubs={clubs} />
                      <span>·</span>
                      <span>{e.logged_date}</span>
                      <span>·</span>
                      <span>{relativeTime(e.created_at)}</span>
                      {/* Only the author can edit or delete (enforced by RLS
                          and re-checked on the edit page); showing the link
                          to anyone else would just lead to a 404. */}
                      {user && e.user_id === user.id && (
                        <>
                          <span>·</span>
                          <Link
                            href={`/entries/${e.id}/edit`}
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            Edit
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {wishlistItems.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Wishlist notes</h2>
            {wishlistItems.map((w) => {
              const author = w.user_id ? authorsById.get(w.user_id) : undefined;
              const clubs = (w.wishlist_item_clubs ?? [])
                .map((wc) => wc.clubs)
                .filter((c): c is { id: string; name: string } => c !== null);
              return (
                <p key={w.id} className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
                  <span>
                    <span className="font-medium text-foreground">{author?.display_name ?? "Unknown"}</span>
                    {w.note ? `: "${w.note}"` : " added this to the wishlist"}
                  </span>
                  <span className="text-xs">
                    <ShareBadges clubs={clubs} />
                  </span>
                  {user && w.user_id === user.id && <DeleteWishlistButton itemId={w.id} />}
                </p>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
