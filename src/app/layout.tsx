import type { Metadata, Viewport } from "next";
import { Geist_Mono, Poppins } from "next/font/google";
import { AppBootSplash } from "./app-boot-splash";
import { RefreshOnReturn } from "./refresh-on-return";
import { ServiceWorkerRegister } from "./sw-register";
import "./globals.css";

// Poppins isn't a variable font on Google Fonts, so (unlike Geist before it)
// the weights actually used app-wide have to be listed explicitly — every
// weight not requested here is a weight Tailwind's font-* utilities would
// silently fall back to the browser faking bold/regular instead of loading.
// Checked via `grep -rohE "font-(thin|...|black)" src/` rather than guessed:
// the app only ever uses normal/medium/semibold/bold.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// No mono usage anywhere in the app (checked: no `font-mono` class exists in
// src/) — kept only as the token's fallback value in globals.css, in case
// something (a future code block, a data table) needs it later.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Coffee Connoisseur",
  description:
    "sip it, score it, snap it, map it — a shared, map-based coffee & pastry tasting journal for friend groups.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Connoisseur", // the iPhone home screen label; see manifest.ts
  },
  icons: {
    icon: "/icons/icon-512.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#C1432F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Browser pinch-zoom scales the whole document, which pushed the tab bar
  // and the map's filter chips off-screen with no way back. Pinch belongs to
  // the map (Leaflet handles it), not the page. Standard for map apps, but
  // it does remove browser zoom as an accessibility aid — the app leans on
  // OS-level Dynamic Type / font scaling instead, which still applies.
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Fixed-height app shell rather than a growing page: `h-[100dvh]`
          tracks the *dynamic* viewport, so it stays correct as mobile
          browser chrome collapses on scroll (100vh does not, and leaves the
          tab bar under the address bar). `overflow-hidden` keeps scrolling
          inside each screen's own container, so the tab bar and map filter
          overlay can never scroll away; `overscroll-none` kills iOS
          rubber-banding of the whole shell. */}
      <body className="flex h-[100dvh] flex-col overflow-hidden overscroll-none">
        {children}
        {/* Sits after children so it renders over them without needing a
            stacking-context fight; it's `fixed inset-0` and removes itself
            once the app has hydrated. */}
        <AppBootSplash />
        <RefreshOnReturn />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
