"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` at import time, so it can only run client-side.
// `ssr: false` is only valid inside a client component, hence this wrapper.
export const MapView = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 items-center justify-center text-sm text-muted">Loading map…</div>
  ),
});
