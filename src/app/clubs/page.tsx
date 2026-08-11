import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/server";
import { createClub, joinClub, regenerateInviteCode } from "./actions";
import { CopyButton } from "./copy-button";

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    joined?: string;
    regenerated?: string;
  }>;
}) {
  const { error, created, joined, regenerated } = await searchParams;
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
    ? await supabase.from("club_members").select("club_id, role, user_id").in("club_id", clubIds)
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

        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Your clubs</h2>
          {clubs.length === 0 && (
            <p className="text-sm text-muted">
              You&apos;re not in a club yet — create or join one below.
            </p>
          )}
          {clubs.map((club) => (
            <Card key={club.id} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">{club.name}</span>
                <span className="rounded-full bg-surface-sunken px-3 py-1 text-xs font-medium text-foreground">
                  {club.role}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <code className="rounded-lg border border-border bg-surface-sunken px-3 py-1.5 text-sm text-foreground">
                  {club.invite_code}
                </code>
                <CopyButton value={club.invite_code ?? ""} />
              </div>

              {club.role === "owner" && (
                <form action={regenerateInviteCode}>
                  <input type="hidden" name="club_id" value={club.id} />
                  <Button type="submit" variant="secondary" className="text-xs">
                    Regenerate code
                  </Button>
                </form>
              )}

              <div className="flex flex-wrap gap-2">
                {(membersByClub.get(club.id) ?? []).map((m) => (
                  <span
                    key={m.userId}
                    className="flex items-center gap-1.5 rounded-full bg-surface-sunken py-1 pl-1 pr-3 text-xs text-foreground"
                  >
                    <Avatar userId={m.userId} name={m.displayName} avatarUrl={m.avatarUrl} size={18} />
                    {m.displayName}
                    {m.role === "owner" ? " · owner" : ""}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <Card>
            <h2 className="text-sm font-semibold text-foreground">Create a new club</h2>
            <form action={createClub} className="mt-4 flex flex-col gap-4">
              <Field label="Club name" name="name" required placeholder="e.g. Bristol Coffee Crew" />
              <Button type="submit">Create club</Button>
            </form>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-foreground">Join a club</h2>
            <form action={joinClub} className="mt-4 flex flex-col gap-4">
              <Field label="Invite code" name="invite_code" required placeholder="e.g. 3F9A2B7C" />
              <Button type="submit" variant="secondary">
                Join
              </Button>
            </form>
          </Card>
        </section>
      </main>
    </div>
  );
}
