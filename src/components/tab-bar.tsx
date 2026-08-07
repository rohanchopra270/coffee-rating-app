"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeedTabIcon, MapTabIcon, ProfileTabIcon } from "./tab-icons";

const TABS = [
  { href: "/", label: "Map", Icon: MapTabIcon },
  { href: "/feed", label: "Feed", Icon: FeedTabIcon },
  { href: "/profile", label: "Profile", Icon: ProfileTabIcon },
] as const;

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav className="flex border-t border-border bg-surface">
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
