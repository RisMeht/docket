import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/signup", "/login", "/privacy", "/terms"],
      disallow: ["/api/", "/admin", "/today", "/upcoming", "/calendar", "/courses", "/settings", "/grades", "/analytics", "/notes", "/updates", "/inbox", "/more", "/starred", "/missing", "/completed", "/onboarding", "/orb-lab", "/scene-shot", "/offline"],
    },
    sitemap: "https://docketplanner.me/sitemap.xml",
    host: "https://docketplanner.me",
  };
}
