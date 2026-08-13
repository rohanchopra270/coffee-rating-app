"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./button";

// A submit button that disables itself while its form is in flight.
//
// Without this, a server action that takes a moment leaves the button live
// and the page looking inert, so people tap again — which is literally how
// three identical clubs got created seconds apart. The unique index on club
// names is the real guarantee; this is what stops the user generating the
// collision in the first place, and gives them something to look at while
// they wait.
//
// useFormStatus must be rendered *inside* the <form> it reports on, which is
// why this is its own component rather than state in the page.
export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  className,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant={variant} className={className} disabled={pending} aria-busy={pending}>
      {pending ? (pendingLabel ?? "Working…") : children}
    </Button>
  );
}
