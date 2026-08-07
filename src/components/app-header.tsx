import Link from "next/link";
import { signOut } from "@/app/actions";

export function AppHeader() {
  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
      <Link href="/" className="font-semibold text-foreground">
        Coffee Grindr
      </Link>
      <form action={signOut}>
        <button type="submit" className="text-sm text-muted underline-offset-2 hover:underline">
          Sign out
        </button>
      </form>
    </header>
  );
}
