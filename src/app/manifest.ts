import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Coffee Connoisseur",
    // Phones cut home screen labels off at around 12 characters.
    short_name: "Connoisseur",
    description:
      "sip it, score it, snap it, map it — a shared, map-based coffee & pastry tasting journal for friend groups.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBFAF7",
    theme_color: "#C1432F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
