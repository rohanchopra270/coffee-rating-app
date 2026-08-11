import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { createProfile } from "./actions";

export default async function OnboardingProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-semibold text-foreground">Set up your profile</h1>
        <p className="mt-1 text-sm text-muted">
          This is what your club sees on your entries and the map.
        </p>

        <form action={createProfile} className="mt-6 flex flex-col gap-4">
          <Field label="Display name" name="display_name" required />
          <Field label="Home city" name="home_city" placeholder="Optional" />
          <Field label="Bio" name="bio" placeholder="Optional, one short line" />
          <Field label="Go-to order" name="go_to_order" placeholder="e.g. oat cortado (optional)" />
          {error && <p className="text-sm text-rust">{error}</p>}
          <Button type="submit" className="mt-2 w-full">
            Save and continue
          </Button>
        </form>
      </Card>
    </main>
  );
}
