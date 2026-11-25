import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/signup", "/login", "/privacy", "/terms"],
      disallow: ["/api/", "/admin", "/today", "/upcoming", "/calendar", "/courses", "/settings", "/grades", "/analytics", "/notes", "/updates", "/inbox", "/more", "/starred", "/missing", "/completed", "/onboarding", "/orb-lab", "/scene-shot", "/offline", "/r/", "/family/", "/rewards", "/files", "/groups", "/activity", "/office-hours", "/hidden", "/canvas-connect", "/flashcards"],
    },
    sitemap: "https://docketplanner.me/sitemap.xml",
    host: "https://docketplanner.me",
  };
}
