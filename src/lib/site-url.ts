const CANONICAL = "https://docketplanner.me";

/** Base URL for links in emails. Always the canonical domain in
 * production: links to a different domain than the sender (especially a
 * shared *.vercel.app host) look like phishing to mail filters, and a
 * redirecting unsubscribe URL breaks one-click unsubscribe. */
export function siteUrl(fallbackOrigin?: string): string {
  const env = process.env.APP_URL?.replace(/\/$/, "");
  if (env && !env.includes("vercel.app")) return env;
  if (process.env.NODE_ENV === "production") return CANONICAL;
  return fallbackOrigin ?? env ?? CANONICAL;
}
