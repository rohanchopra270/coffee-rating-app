"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeedTabIcon, MapTabIcon, ProfileTabIcon } from "./icons";

const TABS = [
  { href: "/", label: "Map", Icon: MapTabIcon },
  { href: "/feed", label: "Feed", Icon: FeedTabIcon },
  { href: "/profile", label: "Profile", Icon: ProfileTabIcon },
] as const;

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
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
              active ? "text-foreground" : "text-muted"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
