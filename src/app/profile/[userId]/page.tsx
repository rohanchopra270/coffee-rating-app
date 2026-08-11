import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { createClient } from "@/lib/supabase/server";

// Read-only view of another member's profile — where a club's member chips
// link to. profiles is globally readable (profiles_select_authenticated),
// not club-scoped, so this deliberately shows only what's already public
// within the app (name, avatar, bio, go-to order, home city) — no per-user
// activity, which wasn't asked for and would need its own privacy thought.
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
