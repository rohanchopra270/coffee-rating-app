import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getMemberActivity } from "@/lib/coffee-data";
import { createClient } from "@/lib/supabase/server";
import { EntryFeedItem } from "@/app/feed/feed-item";

export default async function MemberEntriesPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && user.id === userId) redirect("/profile/entries");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) notFound();

  // RLS (author or shared-club-member) already restricts this to exactly
  // what the viewer is entitled to see — see the comment on
  // getMemberActivity in coffee-data.ts.
  const { entries } = await getMemberActivity(supabase, userId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <div className="flex flex-col gap-1 border-b border-border p-4">
        <Link href={`/profile/${userId}`} className="text-xs text-muted underline">
          Back to profile
        </Link>
        <h1 className="text-lg font-semibold text-foreground">{profile.display_name}&apos;s coffees logged</h1>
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
