/** The browser side of lib/holiday-preview.ts: admins (from /api/me) and the
 * test site see the holidays before Dec 1. */
export function holidayPreviewHost(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.host;
  return h === "test.docketplanner.me" || h.startsWith("localhost") || h.startsWith("127.0.0.1") || (h.endsWith(".vercel.app") && !h.startsWith("docket-self"));
}
