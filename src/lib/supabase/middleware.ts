import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

const PUBLIC_PATHS = ["/login", "/signup"];

// The component harness renders client components with fixture data and
// touches no user data. It 404s in production (see the route itself); this
// keeps it reachable without a session when running tests locally.
const isHarnessPath = (pathname: string) =>
  process.env.NODE_ENV !== "production" && pathname.startsWith("/dev-harness");

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refreshes the auth session cookie on every request. Required by
  // @supabase/ssr so Server Components always see a valid session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    return NextResponse.redirect(url);
  };

  // /auth/confirm handles its own redirect after verifying the email link.
  if (pathname === "/auth/confirm" || isHarnessPath(pathname)) {
    return supabaseResponse;
  }

  if (!user) {
    if (PUBLIC_PATHS.includes(pathname)) {
      return supabaseResponse;
    }
    return redirectTo("/login");
  }

  if (PUBLIC_PATHS.includes(pathname)) {
    return redirectTo("/");
  }

  // Gate everything behind having a profile row, since the rest of the app
  // (attribution on entries/pins) depends on one existing.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, welcomed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile && pathname !== "/onboarding/profile") {
    return redirectTo("/onboarding/profile");
  }
  if (profile && pathname === "/onboarding/profile") {
    return redirectTo("/");
  }

  // /welcome is a walkthrough shown after onboarding and again on every
  // sign-in, until dismissed for that session (see signIn in
  // src/app/login/actions.ts, which clears welcomed_at on each successful
  // login). Same enforcement shape as the onboarding/profile gate above: a
  // server-side flag on the profiles row, not a client-side one, since this
  // is a PWA people add to more than one device and a localStorage flag
  // would only ever fire on first install, not every sign-in.
  if (profile && !profile.welcomed_at && pathname !== "/welcome") {
    return redirectTo("/welcome");
  }
  if (profile?.welcomed_at && pathname === "/welcome") {
    return redirectTo("/");
  }

  return supabaseResponse;
}
