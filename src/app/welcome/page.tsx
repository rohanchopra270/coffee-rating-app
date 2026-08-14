import { Button } from "@/components/ui/button";
import { ratingColor } from "@/lib/rating-color";
import { dismissWelcome } from "./actions";

// Ratings chosen to land exactly on a ramp stop (spec #palette "Rating ramp
// (1-10, continuous)": stops at 1/4/7/10 are rust/amber/olive/moss with no
// interpolation) — these dots are colour-identical to the real ramp, not a
// hand-picked approximation of it, and they can never drift from the real
// map beans since both read the same function.
const RAMP_LEGEND = [
  { rating: 1, label: "meh, wouldn't rush back" },
  { rating: 4, label: "decent, would sip again" },
  { rating: 7, label: "good, tell your friends" },
  { rating: 10, label: "life-changing. a must-visit." },
];

function LegendBean({ color, hollow = false }: { color: string; hollow?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="flex-shrink-0">
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="7.5"
        fill={hollow ? "none" : color}
        stroke={hollow ? color : "none"}
        strokeWidth={hollow ? 1.5 : 0}
        strokeDasharray={hollow ? "3 2" : undefined}
        transform="rotate(-20 8 8)"
      />
    </svg>
  );
}

// Walkthrough shown after onboarding and again on every sign-in, until
// dismissed for that session (see the welcomed_at gate in
// src/lib/supabase/middleware.ts and signIn in src/app/login/actions.ts). No
// AppHeader/TabBar, matching the other pre-app screens (login, signup,
// onboarding/profile): this is a clean takeover, not a screen you navigate
// within the app to.
export default function WelcomePage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background">
      <div className="flex flex-col items-center gap-3.5 px-7 pb-7 pt-8">
        <svg width="72" height="72" viewBox="0 0 160 160" aria-hidden="true" className="text-rust">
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
        <h1 className="text-[26px] font-bold tracking-tight text-foreground">Coffee Grindr</h1>
        <p className="text-center text-sm font-semibold tracking-wide text-rust">
          rate it, date it, snap it, map it
        </p>
      </div>

      <p className="px-7 pb-5 text-center text-base leading-relaxed text-foreground">
        A shared coffee &amp; pastry journal for you and your mates. Rate what you drink, upload a pic
        and watch the map fill up with beans.
      </p>

      <div className="mx-7 mb-6 h-px bg-border" />

      <section className="flex flex-col gap-2.5 px-7 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-base">
            ☕️
          </span>
          <h2 className="text-lg font-bold text-foreground">Bean there? Log it.</h2>
        </div>
        <div className="flex flex-col gap-1.5 pl-10">
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">1. Find the cafe</b> — search or drop a pin
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">2. Snap a photo</b> — of the coffee, the pastry, the company
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">3. Rate it 1–10</b> — slide the dial
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">4. Add a comment</b> — become the coffee critique you&apos;ve
            always wanted to be
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-2.5 px-7 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-base">
            📍
          </span>
          <h2 className="text-lg font-bold text-foreground">Populate the map</h2>
        </div>
        <p className="pl-10 text-sm leading-relaxed text-muted">
          Every bean you drop is coloured by your 1–10 rating:
        </p>
        <div className="flex flex-col gap-2 pl-10">
          {RAMP_LEGEND.map(({ rating, label }) => (
            <div key={rating} className="flex items-center gap-2.5">
              <LegendBean color={ratingColor(rating)} />
              <span className="text-sm text-muted">{label}</span>
            </div>
          ))}
          <div className="flex items-center gap-2.5">
            <LegendBean color="var(--color-stone)" hollow />
            <span className="text-sm text-muted">hollow bean = on your wishlist</span>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2.5 px-7 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-base">
            👥
          </span>
          <h2 className="text-lg font-bold text-foreground">Share with your Coffee Club</h2>
        </div>
        <p className="pl-10 text-sm leading-relaxed text-muted">
          Coffee Clubs are the place to socialise and view each other&apos;s ratings — join one with an
          invite code or link, or start your own. Be in as many clubs as you like.
        </p>
      </section>

      <form action={dismissWelcome} className="mt-auto flex flex-col items-center gap-2.5 px-7 pb-8 pt-2">
        <Button type="submit" className="h-[52px] w-full text-base">
          Let&apos;s get grinding →
        </Button>
        <p className="text-xs text-stone">you&apos;re in good (caffeinated) company</p>
      </form>
    </div>
  );
}
