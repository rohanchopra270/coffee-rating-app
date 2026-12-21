import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { signIn } from "./actions";
import { DemoButton } from "./demo-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-semibold text-foreground">Log in</h1>
        <p className="mt-1 text-sm text-muted">Welcome back to Coffee Connoisseur.</p>

        <form action={signIn} className="mt-6 flex flex-col gap-4">
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="submit" className="mt-2 w-full">
            Log in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New here?{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-2">
            Create an account
          </Link>
        </p>

        <div className="mt-6 border-t border-border pt-6">
          <DemoButton />
        </div>
      </Card>
    </main>
  );
}
