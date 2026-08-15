"use client";

import { useFormStatus } from "react-dom";
import { GrindingLoader } from "@/components/grinding-loader";
import { Button } from "@/components/ui/button";

// The welcome screen's dismiss button, plus the loading takeover it raises.
//
// dismissWelcome writes welcomed_at and then redirects to the map, and the
// map is the app's heaviest screen — it fetches every visible bean, then
// mounts Leaflet and its tiles. `pending` stays true across the whole of
// that, action and navigation both, so the loader covers exactly the gap
// where the old build left the welcome screen sitting there looking like
// the tap had missed.
//
// useFormStatus reports on the nearest enclosing <form>, so this has to
// render inside it — which is why the button lives here rather than being
// passed in from the page.
export function GrindingCta() {
  const { pending } = useFormStatus();

  return (
    <>
      {pending && <GrindingLoader />}
      <Button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="h-[52px] w-full text-base"
      >
        Let&apos;s get grinding →
      </Button>
    </>
  );
}
