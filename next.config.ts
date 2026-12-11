import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep verification builds separate from a running development server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Shown on the What's new page (the commit this build came from).
  env: { NEXT_PUBLIC_BUILD: (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7) },
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    // Security headers on every page and API response.
    const security = [
      // Nobody can show Docket inside their own page (clickjacking).
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      // Camera and microphone only for recording a submission, here.
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
    ];
    return [
      { source: "/:path*", headers: security },
      // The background pictures rarely change: let the browser keep them
      // instead of re-checking on every load (slow networks left the app
      // with no background).
      { source: "/scenes/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/themes/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      // The scanner's page-finding model (3.4 MB) is fixed per scanic
      // version: phones keep it, so the scanner opens fast after the first time.
      { source: "/vendor/scanic-ml/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }] },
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
