import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Docket",
    short_name: "Docket",
    description:
      "A free planner for Canvas.",
    id: "/today",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    // Desktop Chrome/Edge: no title bar with the page title in it — the app
    // runs edge to edge with just the window buttons (see .wco-drag).
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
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
