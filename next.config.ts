import type { NextConfig } from "next";

const extraOrigin = process.env.SERVER_ACTIONS_EXTRA_ORIGIN;

const nextConfig: NextConfig = {
  // Only the Dockerfile sets this. Vercel does its own packaging, and
  // `next start` doesn't support standalone output.
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,
  // Codespaces' port forwarding rewrites the Origin header to localhost, which
  // fails Next's cross-site check and breaks every form, login included.
  // compose.yaml sets this only inside a codespace; leave it unset elsewhere,
  // since it relaxes that check for the origin named.
  experimental: extraOrigin
    ? { serverActions: { allowedOrigins: [extraOrigin] } }
    : undefined,
};

export default nextConfig;
