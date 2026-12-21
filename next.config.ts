import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Dockerfile sets this. Vercel does its own packaging, and
  // `next start` doesn't support standalone output.
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,
};

export default nextConfig;
