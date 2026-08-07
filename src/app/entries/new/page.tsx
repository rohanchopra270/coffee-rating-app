import { createClient } from "@/lib/supabase/server";
import { EntryWizard } from "./entry-wizard";

type ClubOption = { id: string; name: string };

export default async function NewEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ cafeId?: string }>;
}) {
  const { cafeId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: membershipRows } = await supabase
    .from("club_members")
    .select("clubs(id, name)")
    .eq("user_id", user!.id)
    .order("joined_at", { ascending: true });

  const clubs = (membershipRows ?? [])
    .map((m) => m.clubs)
    .filter((c): c is ClubOption => c !== null);

  const { data: lastEntry } = await supabase
    .from("entries")
    .select("club_id")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const defaultClubId = lastEntry?.club_id ?? clubs[0]?.id ?? null;

  let initialCafe = null;
  if (cafeId) {
    const { data } = await supabase
      .from("cafes")
      .select("id, name, lat, lng, address")
      .eq("id", cafeId)
      .maybeSingle();
    initialCafe = data ?? null;
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col p-4">
      <EntryWizard clubs={clubs} defaultClubId={defaultClubId} initialCafe={initialCafe} />
    </main>
  );
}
