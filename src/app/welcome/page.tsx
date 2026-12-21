import { Logo } from "@/components/logo";
import { ratingColor } from "@/lib/rating-color";
import { dismissWelcome } from "./actions";
import { GrindingCta } from "./grinding-cta";

// Ratings chosen to land exactly on a ramp stop (spec #palette "Rating ramp
// (1-10, continuous)": stops at 1/4/7/10 are rust/amber/olive/moss with no
// interpolation) — these dots are colour-identical to the real ramp, not a
// hand-picked approximation of it, and they can never drift from the real
// map beans since both read the same function.
const RAMP_LEGEND = [
  { rating: 1, label: "regrettable. we shan't speak of it." },
  { rating: 4, label: "perfectly drinkable" },
  { rating: 7, label: "distinguished. tell your friends." },
  { rating: 10, label: "exquisite. a must-visit." },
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
        <Logo className="h-[72px] w-[72px]" />
        <h1 className="text-[26px] font-bold tracking-tight text-foreground">Coffee Connoisseur</h1>
        <p className="text-center text-sm font-semibold tracking-wide text-rust">
          sip it, score it, snap it, map it
        </p>
      </div>

      <p className="px-7 pb-5 text-center text-base leading-relaxed text-foreground">
        A tasting journal for you and your fellow connoisseurs. Score every cup, snap the evidence and map
        your finest finds.
      </p>

      <div className="mx-7 mb-6 h-px bg-border" />

      <section className="flex flex-col gap-2.5 px-7 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-base">
            ☕️
          </span>
          <h2 className="text-lg font-bold text-foreground">Bean there? Review it.</h2>
        </div>
        <div className="flex flex-col gap-1.5 pl-10">
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">1. Find the cafe</b> — search or drop a pin
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">2. Snap a photo</b> — of the coffee, the pastry, the company
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">3. Score it 1–10</b> — slide the dial
          </p>
          <p className="text-sm leading-snug text-muted">
            <b className="text-foreground">4. Add tasting notes</b> — become the connoisseur you&apos;ve
            always wanted to be
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-2.5 px-7 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-base">
            📍
          </span>
          <h2 className="text-lg font-bold text-foreground">Curate your map</h2>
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
          <h2 className="text-lg font-bold text-foreground">Compare notes with your Coffee Club</h2>
        </div>
        <p className="pl-10 text-sm leading-relaxed text-muted">
          Coffee Clubs are the place to socialise and view each other&apos;s ratings — join one with an
          invite code or link, or start your own. Be in as many clubs as you like.
        </p>
      </section>

      <form action={dismissWelcome} className="mt-auto flex flex-col items-center gap-2.5 px-7 pb-8 pt-2">
        <GrindingCta />
        <p className="text-xs text-stone">you&apos;re in discerning (caffeinated) company</p>
      </form>
    </div>
  );
}
