// Decision logic for the cold-start splash (src/app/app-boot-splash.tsx),
// kept pure and out of the component so both halves are directly testable —
// the component itself is then a thin shell over these two calls.

// Screens shown before the app proper. Reopening straight onto one of these
// is a sign-in, not an app launch, and they're light enough to need no
// cover — the welcome screen in particular raises its own beans on submit,
// and two of them back to back would be silly.
const PRE_APP_ROUTES = ["/login", "/signup", "/welcome", "/onboarding", "/auth"];

// The harness mounts real components for browser tests; a splash over it
// would sit in front of every one of them and every test would have to wait
// it out.
const EXCLUDED_ROUTES = ["/dev-harness"];

export function shouldShowBootSplash(pathname: string): boolean {
  const blocked = [...PRE_APP_ROUTES, ...EXCLUDED_ROUTES];
  // Prefix match on a path boundary, so "/login" and "/login/whatever" are
  // both pre-app but a hypothetical "/loginary" would not be.
  return !blocked.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Floor on how long the splash stays up, measured from navigation start
// rather than from mount. Long enough for the beans to be seen: some of this
// is spent before the first paint, so about a second and a half is on screen.
export const MIN_VISIBLE_MS = 2000;

// The same idea for "Let's get grinding", held on the server while it saves.
// Opening the map takes a further moment on top.
export const MIN_GRINDING_MS = 1500;

// How much longer to hold the splash, given how long the user has already
// been waiting. On a fast load this stops it flashing past in two frames; on
// a slow one the elapsed time already exceeds the floor, so it returns 0 and
// hands over the instant hydration finishes rather than adding delay to a
// load that was already slow.
export function splashRemainingMs(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return MIN_VISIBLE_MS;
  return Math.max(0, MIN_VISIBLE_MS - elapsedMs);
}
