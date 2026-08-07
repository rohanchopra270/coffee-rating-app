"use server";

import { createClient } from "@/lib/supabase/server";

type ActionResult = { error: string } | { ok: true };

export async function updateProfile(input: {
  displayName: string;
  homeCity: string | null;
  bio: string | null;
  goToOrder: string | null;
  avatarUrl: string | null;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };
  if (!input.displayName.trim()) return { error: "Display name is required." };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: input.displayName.trim(),
      home_city: input.homeCity,
      bio: input.bio,
      go_to_order: input.goToOrder,
      avatar_url: input.avatarUrl,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };
  return { ok: true };
}

export async function sendPasswordReset(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Not authenticated" };

  const { error } = await supabase.auth.resetPasswordForEmail(user.email);
  if (error) return { error: error.message };
  return { ok: true };
}
