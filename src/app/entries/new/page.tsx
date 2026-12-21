import { createClient } from "@/lib/supabase/server";
import { EntryWizard } from "./entry-wizard";

type ClubOption = { id: string; name: string };

export default async function NewEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ cafeId?: string; lat?: string; lng?: string }>;
}) {
  const { cafeId, lat, lng } = await searchParams;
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

  let initialCafe = null;
  if (cafeId) {
    const { data } = await supabase
      .from("cafes")
      .select("id, name, lat, lng, address, createdBy:created_by")
      .eq("id", cafeId)
      .maybeSingle();
    initialCafe = data ?? null;
  }

  // Arriving from a long-press on the Map: coordinates but no cafe yet, so
  // the wizard opens at "confirm" with an unnamed pin at that spot. Guard
  // against non-numeric values rather than letting NaN reach the map.
  const droppedLat = Number(lat);
  const droppedLng = Number(lng);
  const droppedPin =
    lat !== undefined && lng !== undefined && Number.isFinite(droppedLat) && Number.isFinite(droppedLng)
      ? { lat: droppedLat, lng: droppedLng }
      : null;

  return (
    <main className="mx-auto flex w-full min-h-0 max-w-lg flex-1 flex-col overflow-y-auto p-4">
      <EntryWizard userId={user!.id} clubs={clubs} initialCafe={initialCafe} droppedPin={droppedPin} />
    </main>
  );
}
