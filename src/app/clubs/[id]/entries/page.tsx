import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getFilteredActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { EntryFeedItem } from "@/app/feed/feed-item";

export default async function ClubEntriesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // clubs is member-only readable (clubs_select_members), so this doubles as
  // the membership check — a non-member gets nothing back and sees 404
  // rather than an empty "0 coffees logged" page for a club they can't see.
  const { data: club } = await supabase.from("clubs").select("id, name").eq("id", id).maybeSingle();
  if (!club) notFound();

  // Every entry shared to this club, from any member — the same
  // specific-club path Map/Feed use, so "chronological, feed-styled" means
  // literally the same component and the same order (most recent first).
  const { entries } = await getFilteredActivity(supabase, user!.id, {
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
        <h1 className="text-lg font-semibold text-foreground">Coffees logged in {club.name}</h1>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {entries.length === 0 && <p className="p-6 text-center text-sm text-muted">No tastings logged yet.</p>}
        <ul className="flex flex-col divide-y divide-border">
          {entries.map((entry) => (
            <EntryFeedItem key={entry.id} entry={entry} />
          ))}
        </ul>
      </div>
    </div>
  );
}
