// Shared loading indicator. Uses the same line-icon language as the rest of
// the app (spec #design-system "Iconography"): a stroked arc, currentColor,
// no filled shapes.
export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className={`animate-spin ${className}`}
      role="status"
      aria-label="Loading"
    >
      {/* Faint full ring, then a bright quarter arc that reads as motion. */}
      <circle cx="12" cy="12" r="9" opacity="0.2" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

// Full-screen fallback for a route segment's loading.tsx. Centred in whatever
// space the segment occupies, so the header/tab bar around it stay put.
export function RouteLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-muted">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
