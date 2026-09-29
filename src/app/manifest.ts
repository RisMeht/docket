import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Docket — Your Canvas, actually organized",
    short_name: "Docket",
    description:
      "Docket connects to Canvas LMS and turns your assignments into a calm, intelligent planner.",
    id: "/today",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    categories: ["education", "productivity"],
    shortcuts: [
      { name: "Today", short_name: "Today", url: "/today", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Inbox", short_name: "Inbox", url: "/inbox", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Calendar", short_name: "Calendar", url: "/calendar", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
    ],
    orientation: "portrait",
    background_color: "#191919",
    theme_color: "#191919",
    icons: [
      { src: "/pwa-icon-192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon-512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon-512-maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
