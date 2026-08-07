"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { sendPasswordReset } from "./actions";

export function PasswordResetButton() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        disabled={status === "sending"}
        onClick={async () => {
          setStatus("sending");
          const result = await sendPasswordReset();
          setStatus("error" in result ? "error" : "sent");
        }}
      >
        {status === "sending" ? "Sending…" : "Send password reset email"}
      </Button>
      {status === "sent" && <p className="mt-2 text-sm text-moss">Check your email for a reset link.</p>}
      {status === "error" && <p className="mt-2 text-sm text-rust">Something went wrong. Try again.</p>}
    </div>
  );
}
