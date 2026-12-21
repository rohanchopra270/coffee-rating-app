import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { createClient } from "@/lib/supabase/server";
import { createClub, joinClub, regenerateInviteCode } from "./actions";
import { DeleteClubButton, LeaveClubButton, RenameClubForm } from "./club-settings";
import { CopyButton } from "./copy-button";

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    joined?: string;
    regenerated?: string;
    renamed?: string;
    club_deleted?: string;
    left?: string;
  }>;
}) {
  const { error, created, joined, regenerated, renamed, club_deleted: clubDeleted, left } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: membershipRows } = await supabase
    .from("club_members")
    .select("role, clubs(id, name, invite_code, created_at)")
    .eq("user_id", user!.id)
    .order("joined_at", { ascending: true });

  const clubs = (membershipRows ?? [])
    .filter((m) => m.clubs !== null)
    .map((m) => ({ ...m.clubs, role: m.role }));

  const clubIds = clubs.map((c) => c.id);
  const { data: memberRows } = clubIds.length
    ? await supabase.from("club_members")
        .select("club_id, role, user_id")
        .in("club_id", clubIds)
        // Same order leave_club uses to choose the next owner.
        .order("joined_at", { ascending: true })
        .order("user_id", { ascending: true })
    : { data: [] };

  // club_members.user_id references auth.users, not public.profiles, so there
  // is no FK for PostgREST to embed across — display names have to be a
  // second lookup keyed by user_id.
  const memberUserIds = Array.from(new Set((memberRows ?? []).map((m) => m.user_id)));
  const { data: memberProfiles } = memberUserIds.length
    ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id", memberUserIds)
    : { data: [] };
  const profileByUserId = new Map((memberProfiles ?? []).map((p) => [p.id, p]));

  const membersByClub = new Map<
    string,
    { userId: string; displayName: string; avatarUrl: string | null; role: string }[]
  >();
  for (const row of memberRows ?? []) {
    const list = membersByClub.get(row.club_id) ?? [];
    const profile = profileByUserId.get(row.user_id);
    list.push({
      userId: row.user_id,
      displayName: profile?.display_name ?? "Unknown",
      avatarUrl: profile?.avatar_url ?? null,
      role: row.role,
    });
    membersByClub.set(row.club_id, list);
  }

  // Counts for the heading bar: every entry/wishlist item shared to a club,
  // from any member — not just the viewer's own. entry_clubs_select grants
  // this to any fellow member (is_club_member(club_id)), same policy that
  // lets getFilteredActivity resolve a specific-club view.
  const { data: entryShareRows } = clubIds.length
    ? await supabase.from("entry_clubs").select("club_id").in("club_id", clubIds)
    : { data: [] };
  const { data: wishlistShareRows } = clubIds.length
    ? await supabase.from("wishlist_item_clubs").select("club_id").in("club_id", clubIds)
    : { data: [] };

  const entryCountByClub = new Map<string, number>();
  for (const row of entryShareRows ?? []) {
    entryCountByClub.set(row.club_id, (entryCountByClub.get(row.club_id) ?? 0) + 1);
  }
  const wishlistCountByClub = new Map<string, number>();
  for (const row of wishlistShareRows ?? []) {
    wishlistCountByClub.set(row.club_id, (wishlistCountByClub.get(row.club_id) ?? 0) + 1);
  }

  const estLabel = (createdAt: string) =>
    new Date(createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full min-h-0 max-w-2xl flex-1 flex-col gap-8 overflow-y-auto p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">Coffee Clubs</h1>
          <Link href="/" className="text-sm text-muted underline underline-offset-2">
            Back to map
          </Link>
        </div>

        {error && <p className="text-sm text-rust">{error}</p>}
        {created && <p className="text-sm text-moss">Club created.</p>}
        {joined && <p className="text-sm text-moss">You joined the club.</p>}
        {regenerated && <p className="text-sm text-moss">Invite code regenerated.</p>}
        {renamed && <p className="text-sm text-moss">Club renamed.</p>}
        {clubDeleted && <p className="text-sm text-moss">Club deleted.</p>}
        {left && <p className="text-sm text-moss">You left the club.</p>}

        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Your clubs</h2>
          {clubs.length === 0 && (
            <p className="text-sm text-muted">
              You&apos;re not in a club yet — create or join one below.
            </p>
          )}
          {clubs.map((club) => {
            const others = (membersByClub.get(club.id) ?? []).filter((m) => m.userId !== user!.id);
            const memberCount = (membersByClub.get(club.id) ?? []).length;
            const entryCount = entryCountByClub.get(club.id) ?? 0;
            const wishlistCount = wishlistCountByClub.get(club.id) ?? 0;
            return (
              <Card key={club.id} className="flex flex-col gap-3">
                {/* Heading bar: name + est. date, role badge, and the three
                    at-a-glance stats. Coffees logged / on wishlist are links
                    rather than plain numbers — they open the same
                    chronological, feed-styled list either screen already
                    uses, scoped to this club's shares. */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    {club.role === "owner" ? (
                      <RenameClubForm clubId={club.id} name={club.name} />
                    ) : (
                      <span className="font-medium text-foreground">{club.name}</span>
                    )}
                    <span className="text-xs text-muted">Est. {estLabel(club.created_at)}</span>
                  </div>
                  <span className="rounded-full bg-surface-sunken px-3 py-1 text-xs font-medium text-foreground">
                    {club.role}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-muted">
                    {memberCount} member{memberCount === 1 ? "" : "s"}
                  </span>
                  <Link
                    href={`/clubs/${club.id}/entries`}
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {entryCount} coffee{entryCount === 1 ? "" : "s"} logged
                  </Link>
                  <Link
                    href={`/clubs/${club.id}/wishlist`}
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {wishlistCount} on wishlist
                  </Link>
                </div>

                <div className="flex items-center gap-2">
                  <code className="rounded-lg border border-border bg-surface-sunken px-3 py-1.5 text-sm text-foreground">
                    {club.invite_code}
                  </code>
                  <CopyButton value={club.invite_code ?? ""} />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {club.role === "owner" && (
                    <form action={regenerateInviteCode}>
                      <input type="hidden" name="club_id" value={club.id} />
                      <Button type="submit" variant="secondary" className="text-xs">
                        Regenerate code
                      </Button>
                    </form>
                  )}
                  {/* The only member has nobody to leave it to; they delete. */}
                  {others.length > 0 && (
                    <LeaveClubButton
                      clubId={club.id}
                      name={club.name}
                      successor={club.role === "owner" ? others[0].displayName : undefined}
                    />
                  )}
                  {club.role === "owner" && <DeleteClubButton clubId={club.id} name={club.name} />}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(membersByClub.get(club.id) ?? []).map((m) => (
                    <Link
                      key={m.userId}
                      href={`/profile/${m.userId}`}
                      className="flex items-center gap-1.5 rounded-full bg-surface-sunken py-1 pl-1 pr-3 text-xs text-foreground hover:bg-border"
                    >
                      <Avatar userId={m.userId} name={m.displayName} avatarUrl={m.avatarUrl} size={18} />
                      {m.displayName}
                      {m.role === "owner" ? " · owner" : ""}
                    </Link>
                  ))}
                </div>
              </Card>
            );
          })}
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <Card>
            <h2 className="text-sm font-semibold text-foreground">Create a new club</h2>
            <form action={createClub} className="mt-4 flex flex-col gap-4">
              <Field label="Club name" name="name" required placeholder="e.g. Bristol Coffee Crew" />
              <SubmitButton pendingLabel="Creating…">Create club</SubmitButton>
            </form>
            <p className="mt-2 text-xs text-muted">Club names must be unique.</p>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-foreground">Join a club</h2>
            <form action={joinClub} className="mt-4 flex flex-col gap-4">
              <Field label="Invite code" name="invite_code" required placeholder="e.g. 3F9A2B7C" />
              <SubmitButton variant="secondary" pendingLabel="Joining…">
                Join
              </SubmitButton>
            </form>
          </Card>
        </section>
      </main>
    </div>
  );
}
