import { headers } from "next/headers";
import type { MetadataRoute } from "next";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  // Phones keep a normal app window (the status bar stays); on a computer the
  // installed app opens full screen, so there is no title bar, toolbar, menu
  // or chevron at all: just Docket. (Chrome has no other way to remove its
  // own title bar: window controls overlay only moves it into the page.)
  const ua = (await headers()).get("user-agent") ?? "";
  const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  return {
    name: "Docket",
    short_name: "Docket",
    description:
      "A free planner for Canvas.",
    id: "/today",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    display_override: phone ? ["standalone", "minimal-ui"] : ["fullscreen", "window-controls-overlay", "standalone", "minimal-ui"],
    categories: ["education", "productivity"],
    // Long-press the app icon.
    shortcuts: [
      { name: "New task", short_name: "New task", url: "/today?action=new-task", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Plan tomorrow", short_name: "Plan", url: "/today?action=plan", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Calendar", short_name: "Calendar", url: "/calendar", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Inbox", short_name: "Inbox", url: "/inbox", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
    ],
    // Opening it again (or a notification) reuses the open app window.
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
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
