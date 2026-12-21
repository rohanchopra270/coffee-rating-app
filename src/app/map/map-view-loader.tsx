"use client";

import dynamic from "next/dynamic";
import { GrindingLoader } from "@/components/grinding-loader";

// Leaflet touches `window` at import time, so it can only run client-side.
// `ssr: false` is only valid inside a client component, hence this wrapper.
//
// The fallback picks up exactly where AppBootSplash leaves off: on a cold
// start the splash covers fetch and hydration, then hands over to this while
// the Leaflet chunk loads and mounts. Same beans either side of the handover,
// so reopening the app is one continuous animation rather than a takeover
// that blinks out into a line of grey text. `inline` because by this point
// the header and tab bar are real and should stay where they are.
export const MapView = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => <GrindingLoader variant="inline" label="Consulting the map…" />,
});
