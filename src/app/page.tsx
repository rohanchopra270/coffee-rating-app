import Link from "next/link";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-foreground">Coffee Grindr</h1>
        <p className="mt-2 text-sm text-muted">
          {profile ? `Signed in as ${profile.display_name}.` : "Foundation is running."}
        </p>
        <p className="mt-1 text-sm text-muted">Map, Feed, and Wishlist haven&apos;t been built yet.</p>
        {user && (
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link href="/clubs">
              <Button type="button">Coffee Clubs</Button>
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
