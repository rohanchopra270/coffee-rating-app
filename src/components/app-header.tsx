import Link from "next/link";
import { signOut } from "@/app/actions";
import { Logo } from "./logo";

export function AppHeader() {
  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
      <Link href="/" className="flex items-center gap-2 font-semibold text-foreground">
        <Logo className="h-7 w-7" />
        Coffee Connoisseur
      </Link>
      <form action={signOut}>
        <button type="submit" className="text-sm text-muted underline-offset-2 hover:underline">
          Sign out
        </button>
      </form>
    </header>
  );
}
