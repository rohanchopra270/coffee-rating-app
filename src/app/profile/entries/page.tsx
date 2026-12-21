import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { getFilteredActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { EntryFeedItem } from "@/app/feed/feed-item";

export default async function MyEntriesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // "mine" is author-scoped regardless of share status (spec #map "My Map"),
  // so this is the full personal history — shared entries included — not
  // just what's visible to fellow club members.
  const { entries } = await getFilteredActivity(supabase, user!.id, {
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
        <h1 className="text-lg font-semibold text-foreground">Coffees logged</h1>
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
