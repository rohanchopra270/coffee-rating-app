"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createClub(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    redirect(`/clubs?error=${encodeURIComponent("Club name is required.")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_club", { p_name: name });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?created=1");
}

export async function joinClub(formData: FormData) {
  const inviteCode = String(formData.get("invite_code") ?? "").trim();
  if (!inviteCode) {
    redirect(`/clubs?error=${encodeURIComponent("Invite code is required.")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("join_club", { p_invite_code: inviteCode });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?joined=1");
}

export async function regenerateInviteCode(formData: FormData) {
  const clubId = String(formData.get("club_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_invite_code", { p_club_id: clubId });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?regenerated=1");
}

export async function renameClub(formData: FormData) {
  const clubId = String(formData.get("club_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_club", { p_club_id: clubId, p_name: name });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?renamed=1");
}

export async function deleteClub(formData: FormData) {
  const clubId = String(formData.get("club_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_club", { p_club_id: clubId });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?club_deleted=1");
}

export async function leaveClub(formData: FormData) {
  const clubId = String(formData.get("club_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_club", { p_club_id: clubId });

  if (error) {
    redirect(`/clubs?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/clubs?left=1");
}
