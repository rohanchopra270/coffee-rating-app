"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Photo links are signed for an hour (createSignedUrls), but an installed app
// can be left open for days. Coming back after a while fetches fresh ones,
// along with anything friends have added. Half-filled forms are kept:
// router.refresh() re-reads server data without resetting client state.
const STALE_AFTER_MS = 30 * 60 * 1000;

export function RefreshOnReturn() {
  const router = useRouter();
  const loadedAt = useRef(0);

  useEffect(() => {
    loadedAt.current = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - loadedAt.current < STALE_AFTER_MS) return;
      loadedAt.current = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  return null;
}
