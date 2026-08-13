"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { FeedTabIcon, MapTabIcon, ProfileTabIcon } from "./icons";
import { Spinner } from "./spinner";

const TABS = [
  { href: "/", label: "Map", Icon: MapTabIcon },
  { href: "/feed", label: "Feed", Icon: FeedTabIcon },
  { href: "/profile", label: "Profile", Icon: ProfileTabIcon },
] as const;

// Swaps the tab's icon for a spinner while its navigation is in flight.
//
// All three tabs are dynamic server-rendered routes, so a tap always costs a
// round trip. Previously nothing acknowledged the tap at all, which reads as
// the app ignoring you — and is what led to repeated tapping elsewhere in the
// app (three identical clubs from three taps on Create).
//
// A loading.tsx fallback would be the usual answer, but each tab page renders
// its own AppHeader and TabBar, so the fallback would blank the chrome and
// make the transition feel worse rather than better. useLinkStatus keeps the
// bar exactly where it is and only changes the icon. Next skips the pending
// state entirely when the route was already prefetched, so this shows up only
// when there is genuinely something to wait for.
//
// Must live inside the <Link> it reports on — hence a separate component.
function TabIcon({ Icon }: { Icon: (props: { className?: string }) => React.ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <Spinner className="h-5 w-5" /> : <Icon className="h-5 w-5" />;
}

export function TabBar() {
  const pathname = usePathname();

  return (
    // pb-[env(safe-area-inset-bottom)]: viewport-fit=cover (layout.tsx) lets
    // content draw under the iOS home-indicator gesture area. In a normal
    // Safari tab that area is covered by Safari's own bottom bar, so the gap
    // goes unnoticed; added to the home screen there's no browser chrome, and
    // without this the tab bar sits flush against the swipe strip. Padding on
    // the nav itself (not each Link) keeps the icons at their normal height
    // and lets the surface colour fill the extra strip below them.
    <nav className="flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            // Explicit prefetch: these are dynamic routes, so their payload
            // isn't fetched ahead of time by default. Warming them is what
            // actually makes the switch instant — the spinner above is the
            // fallback for when it hasn't finished.
            prefetch
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
              active ? "text-foreground" : "text-muted"
            }`}
          >
            <TabIcon Icon={Icon} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
