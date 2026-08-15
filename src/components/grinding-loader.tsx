import { useId } from "react";

// Where each falling bean starts across the cup's mouth, and how far into
// the loop it begins — staggered so they arrive in a stream rather than as
// one rank dropping in unison.
const BEANS = [
  { x: 62, delay: "0s" },
  { x: 80, delay: "0.28s" },
  { x: 98, delay: "0.56s" },
  { x: 71, delay: "0.84s" },
  { x: 89, delay: "1.12s" },
];

// The cup from the app mark (see the logo in src/app/welcome/page.tsx), kept
// as one shared path string so the fill is clipped to exactly the shape
// that's drawn — the coffee can never ride outside the cup it's poured into.
const CUP_BODY = "M50 104 L110 104 L103 156 Q80 163 57 156 Z";

// Full-screen "this is working, hold on" state, themed as beans dropping
// into the cup and filling it.
//
// Deliberately a takeover rather than an inline spinner: it covers a
// navigation, so the page underneath is about to be replaced anyway and a
// small spinner in the corner of a screen you're leaving reads as a stall.
export function GrindingLoader({ label = "Grinding…" }: { label?: string }) {
  // Two of these on one page would otherwise share a clipPath id and the
  // second would clip against the first.
  const clipId = useId();

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-6 bg-background"
    >
      <svg width="150" height="188" viewBox="0 0 160 200" aria-hidden="true" className="text-rust">
        <defs>
          <clipPath id={clipId}>
            <path d={CUP_BODY} />
          </clipPath>
        </defs>

        {BEANS.map((bean) => (
          <g key={bean.x} className="grind-bean" style={{ animationDelay: bean.delay }}>
            <g transform={`rotate(-18 ${bean.x} 48)`}>
              <ellipse cx={bean.x} cy="48" rx="8" ry="10.5" fill="currentColor" />
              {/* The crema slit, same detail the map beans carry. */}
              <path
                d={`M${bean.x} 38.5 Q${bean.x - 3} 48 ${bean.x} 57.5`}
                stroke="var(--color-background)"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </g>
        ))}

        {/* Coffee level, clipped to the cup and scaled from its base. Opaque
            enough to read as coffee — at a low alpha the rust washes out to
            pink and the cup looks empty. */}
        <g clipPath={`url(#${clipId})`}>
          <rect x="48" y="104" width="64" height="60" fill="currentColor" opacity="0.62" className="grind-fill" />
        </g>

        <path d={CUP_BODY} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="44" y="92" width="72" height="13" rx="6.5" fill="currentColor" />
        <path
          d="M110 114 Q132 114 132 131 Q132 148 110 146"
          stroke="currentColor"
          strokeWidth="6.5"
          fill="none"
          strokeLinecap="round"
        />
      </svg>

      <p className="text-base font-semibold text-foreground">{label}</p>
    </div>
  );
}
