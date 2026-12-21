import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/lib/supabase/server";

// Redirects here are relative on purpose. In a container the server binds to
// 0.0.0.0 and `request.url` reports that as its host, so an absolute URL built
// from it sends people to https://0.0.0.0:3000.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      redirect(safeNextPath(searchParams.get("next")));
    }
  }

  redirect("/login?error=" + encodeURIComponent("That link is invalid or has expired."));
}
