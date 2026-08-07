"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const display_name = String(formData.get("display_name") ?? "").trim();
  if (!display_name) {
    redirect("/onboarding/profile?error=" + encodeURIComponent("Display name is required."));
  }

  const home_city = String(formData.get("home_city") ?? "").trim() || null;
  const bio = String(formData.get("bio") ?? "").trim() || null;
  const go_to_order = String(formData.get("go_to_order") ?? "").trim() || null;

  const { error } = await supabase.from("profiles").insert({
    id: user.id,
    display_name,
    home_city,
    bio,
    go_to_order,
  });

  if (error) {
    redirect(`/onboarding/profile?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/");
}
