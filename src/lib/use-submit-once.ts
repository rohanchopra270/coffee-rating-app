"use client";

import { useCallback, useRef, useState } from "react";

// Runs a submit handler at most once, and — when it succeeds — leaves the
// caller locked instead of releasing it.
//
// Both halves fix a real duplicate. The handlers this replaces did:
//
//     setSaving(true);
//     const result = await createEntry(...);
//     setSaving(false);          // <- button live again, still on this page
//     router.push("/?saved=1");
//
// router.push starts a client navigation and returns immediately; per Next's
// own guide, "until that navigation completes, the page keeps rendering the
// old URL state". So between those last two lines the user is sitting on the
// filled-in form with a working Save button, for as long as the Map — the
// heaviest screen in the app — takes to fetch its beans and mount Leaflet.
// Tapping again there, which is exactly what someone does when a button
// appears to have done nothing, wrote a second entry.
//
// So on success the lock is never released: the button stays disabled and
// stays on its "Saving…" label until the navigation replaces the screen. Only
// a failure unlocks it, because only a failure leaves the user somewhere they
// can sensibly retry from.
//
// The ref is the other half. `busy` is state, so it only disables the button
// on the next render; a ref flips synchronously inside the first call and so
// closes the gap where two taps dispatched back to back could both get past
// the check.
export function useSubmitOnce() {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  // `attempt` resolves true when it has committed and navigated away (stay
  // locked), false when it failed and the user should be able to try again.
  // A throw counts as a failure, so an unexpected error can't strand the
  // form in a permanently disabled state.
  const submit = useCallback(async (attempt: () => Promise<boolean>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);

    let committed = false;
    try {
      committed = await attempt();
    } finally {
      if (!committed) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }, []);

  return { busy, submit };
}
