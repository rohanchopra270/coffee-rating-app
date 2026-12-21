import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EditEntryForm } from "./edit-entry-form";

type ClubOption = { id: string; name: string };

export default async function EditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: entry } = await supabase
    .from("entries")
    .select(
      "id, cafe_id, user_id, entry_type, item_name, rating, comment, photo_url, logged_date, cafes(name, lat, lng), entry_clubs(club_id)",
    )
    .eq("id", id)
    .maybeSingle();

  // RLS already hides entries this user can't see at all; this additionally
  // stops a club member opening the edit form for someone else's entry,
  // which they *can* read but must not change.
  if (!entry || entry.user_id !== user.id) notFound();

  const { data: membershipRows } = await supabase
    .from("club_members")
    .select("clubs(id, name)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true });

  const clubs = (membershipRows ?? [])
    .map((m) => m.clubs)
    .filter((c): c is ClubOption => c !== null);

  const photoUrl = entry.photo_url
    ? ((await supabase.storage.from("entry-photos").createSignedUrl(entry.photo_url, 3600)).data
        ?.signedUrl ?? null)
    : null;

  return (
    <main className="mx-auto flex w-full min-h-0 max-w-lg flex-1 flex-col overflow-y-auto p-4">
      <EditEntryForm
        clubs={clubs}
        entry={{
          id: entry.id,
          cafeId: entry.cafe_id,
          cafeName: entry.cafes?.name ?? "this cafe",
          cafePoint: entry.cafes ? [entry.cafes.lat, entry.cafes.lng] : null,
          entryType: entry.entry_type === "pastry" ? "pastry" : "coffee",
          itemName: entry.item_name,
          rating: entry.rating ?? 5,
          comment: entry.comment,
          photoPath: entry.photo_url,
          photoUrl,
          loggedDate: entry.logged_date,
          clubIds: (entry.entry_clubs ?? []).map((ec) => ec.club_id),
        }}
      />
    </main>
  );
}
