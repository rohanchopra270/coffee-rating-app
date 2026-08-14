"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function dismissWelcome() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // No error branch: if this update fails, welcomed_at stays null and the
  // middleware gate simply keeps them on /welcome — a self-correcting
  // fallback, not a state that needs its own error message. Cleared again on
  // their next sign-in (see signIn in src/app/login/actions.ts), so this
  // only needs to dismiss for the current session, not forever.
  await supabase.from("profiles").update({ welcomed_at: new Date().toISOString() }).eq("id", user.id);

  redirect("/");
}
