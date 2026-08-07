"use client";

import dynamic from "next/dynamic";

export const PinPicker = dynamic(() => import("./pin-picker").then((m) => m.PinPicker), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center text-sm text-muted">Loading map…</div>
  ),
});
