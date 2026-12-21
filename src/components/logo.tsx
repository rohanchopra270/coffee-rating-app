// The app mark: a mug with a coffee bean cut out of it. Same drawing as
// public/coffee-connoisseur-logo.svg, which the app icons are generated from.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" className={`text-rust ${className}`}>
      <rect width="160" height="160" rx="34" fill="currentColor" />
      <path d="M46 58 L114 58 L106 122 Q80 130 54 122 Z" className="fill-background" />
      <rect x="42" y="50" width="76" height="14" rx="7" className="fill-background" />
      <path
        d="M112 68 Q136 68 136 88 Q136 108 112 106"
        strokeWidth="9"
        fill="none"
        strokeLinecap="round"
        className="stroke-background"
      />
      <ellipse cx="80" cy="90" rx="19" ry="26" fill="currentColor" transform="rotate(-8 80 90)" />
      <path
        d="M80 66 Q73 90 80 114"
        strokeWidth="3"
        fill="none"
        transform="rotate(-8 80 90)"
        className="stroke-background"
      />
    </svg>
  );
}
