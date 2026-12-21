"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GrindingLoader } from "@/components/grinding-loader";
import { shouldShowBootSplash, splashRemainingMs } from "@/lib/boot-splash";

// Reopening the installed PWA is a cold document load: the JS bundle has to
// be fetched, parsed and hydrated, and the Map then dynamic-imports Leaflet
// on top of that. Until this existed the user watched an empty shell through
// all of it, which on a phone reads as the app having failed to open.
//
// Deliberately NOT a root loading.tsx. That would be the obvious mechanism,
// but a loading.tsx at the app root is the Suspense fallback for every
// nested route without a closer one — so a full-screen takeover would fire
// on ordinary tab switches to Feed and Profile too, undoing the
// keep-the-chrome-in-place loading states those tabs were given precisely so
// switching wouldn't blank the screen.
//
// Living in the root layout instead means it shows once per document load
// and never again: a client-side navigation re-renders this component but
// never remounts it, so `visible` stays false for the rest of the session.
// Which routes it covers and how long it holds are both in
// src/lib/boot-splash.ts, where they can be tested directly.
export function AppBootSplash() {
  const pathname = usePathname();
  // Starts true so the splash is in the server-rendered HTML and paints with
  // the very first frame, rather than waiting for the JS whose loading it
  // exists to cover.
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // This effect running *is* the signal that hydration is done.
    // performance.now() is measured from navigation start on the initial
    // document, so it's how long the user has already been waiting.
    const timer = setTimeout(() => setVisible(false), splashRemainingMs(performance.now()));
    return () => clearTimeout(timer);
  }, []);

  if (!visible || !shouldShowBootSplash(pathname)) return null;

  return <GrindingLoader label="Warming the cups…" />;
}
