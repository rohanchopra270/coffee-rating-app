"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  // Re-arm the first-run walkthrough on every sign-in (not just once ever):
  // clearing welcomed_at here means the welcomed_at gate in
  // src/lib/supabase/middleware.ts sends the very next request to /welcome.
  // A no-op if the profile row doesn't exist yet (pre-onboarding), since
  // that gate takes priority anyway.
  if (data.user) {
    await supabase.from("profiles").update({ welcomed_at: null }).eq("id", data.user.id);
  }

  redirect("/");
}
