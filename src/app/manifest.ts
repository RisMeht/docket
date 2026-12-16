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
    // Long-press the app icon (Android and computers; iOS doesn't show them).
    shortcuts: [
      { name: "New task", short_name: "New task", url: "/today?action=new-task", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Scan homework", short_name: "Scan", url: "/scans?scan=1", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Today", short_name: "Today", url: "/today", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
      { name: "Ask Docket", short_name: "Ask", url: "/today?action=assistant", icons: [{ src: "/pwa-icon-192", sizes: "192x192" }] },
    ],
    // Share files, links or text to Docket from another app (Android,
    // Chrome, Edge). The service worker keeps the files and opens the "Share
    // to Docket" sheet (turn in, attach to a task, save to Scans, new task);
    // a link or text alone opens New task, filled in. iPhone has no web share
    // target: see docs/APP_STORE_PLAN.md (Share Extension).
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "share_title",
        text: "share_text",
        url: "share_url",
        files: [{
          name: "files",
          accept: [
            "application/pdf", "image/*", "text/plain", "application/msword", "application/rtf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint", "application/vnd.ms-excel", "application/vnd.oasis.opendocument.text",
            ".pdf", ".jpg", ".jpeg", ".png", ".heic", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".txt", ".rtf", ".odt", ".pages", ".key", ".numbers",
          ],
        }],
      },
    },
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
