"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GrindingLoader } from "@/components/grinding-loader";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

// Signs the visitor in anonymously and fills their account with sample data.
// Done from the browser, not a server action, because Supabase limits
// anonymous sign-ins per address: from the server, every visitor would share
// one allowance.
export function DemoButton() {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async () => {
    setStarting(true);
    setFailed(false);
    const supabase = createClient();
    try {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) throw signInError;
      const { error } = await supabase.rpc("start_demo");
      if (error) {
        await supabase.auth.signOut();
        throw error;
      }
      router.push("/");
    } catch {
      setStarting(false);
      setFailed(true);
    }
  };

  return (
    <div className="flex flex-col gap-2 text-center">
      {starting && <GrindingLoader />}
      <Button type="button" variant="secondary" disabled={starting} onClick={start} className="w-full">
        Try the demo
      </Button>
      <p className="text-xs text-muted">
        No account needed. You get your own sample coffees, cleared after a day.
      </p>
      {failed && (
        <p role="alert" className="text-sm text-rust">
          The demo couldn&apos;t start. Please try again in a few minutes.
        </p>
      )}
    </div>
  );
}
