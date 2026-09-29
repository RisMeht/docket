import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // App pages are dynamic (auth-gated layout), which Next doesn't cache
    // client-side by default — every sidebar click waited on a server
    // round trip. Keep visited/prefetched pages for 5 minutes; the data on
    // them is live via SWR anyway.
    staleTimes: { dynamic: 300, static: 300 },
  },
};

export default nextConfig;
