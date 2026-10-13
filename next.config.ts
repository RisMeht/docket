import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Shown on the What's new page (the commit this build came from).
  env: { NEXT_PUBLIC_BUILD: (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7) },
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    return [
      // The background pictures rarely change: let the browser keep them
      // instead of re-checking on every load (slow networks left the app
      // with no background).
      { source: "/scenes/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
  experimental: {
    // App pages are dynamic (auth-gated layout), which Next doesn't cache
    // client-side by default — every sidebar click waited on a server
    // round trip. Keep visited/prefetched pages for 5 minutes; the data on
    // them is live via SWR anyway.
    staleTimes: { dynamic: 300, static: 300 },
  },
};

export default nextConfig;
