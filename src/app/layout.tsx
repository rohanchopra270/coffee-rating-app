import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ServiceWorkerRegister } from "./sw-register";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Coffee Grindr",
  description:
    "rate it, date it, snap it, map it — a shared, map-based coffee & pastry journal for friend groups.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Coffee Grindr",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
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
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
