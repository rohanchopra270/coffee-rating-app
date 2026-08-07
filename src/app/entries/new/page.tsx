import Link from "next/link";
import { Card } from "@/components/ui/card";

export default function NewEntryPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-sm text-center">
        <h1 className="text-xl font-semibold text-foreground">Coming soon</h1>
        <p className="mt-2 text-sm text-muted">
          The add-entry flow (find cafe, photo, rate, wishlist) hasn&apos;t been built yet.
        </p>
        <Link href="/" className="mt-4 inline-block text-sm text-foreground underline underline-offset-2">
          Back to map
        </Link>
      </Card>
    </main>
  );
}
