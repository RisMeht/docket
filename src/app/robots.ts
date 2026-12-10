import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { isTestSiteHost } from "@/lib/test-site";

/** On the test site (test.docketplanner.me and previews) nothing may be
 * crawled; the live site's rules are unchanged. Reading the host makes this
 * a per-request route, which is fine for one small text file. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host") ?? "";
  if (isTestSiteHost(host)) return { rules: { userAgent: "*", disallow: ["/"] } };
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: ["/api/", "/admin", "/today", "/upcoming", "/calendar", "/courses", "/settings", "/grades", "/analytics", "/notes", "/updates", "/inbox", "/more", "/starred", "/missing", "/completed", "/onboarding", "/orb-lab", "/scene-shot", "/offline", "/r/", "/family/", "/rewards", "/files", "/groups", "/projects", "/activity", "/office-hours", "/hidden", "/canvas-connect", "/flashcards", "/friends", "/guide", "/invite", "/splash", "/reset-password"],
    },
    sitemap: "https://docketplanner.me/sitemap.xml",
    host: "https://docketplanner.me",
  };
}
