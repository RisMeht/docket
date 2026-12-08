import type { MetadataRoute } from "next";
import { GUIDES } from "@/components/marketing/guide-page";
import { ARTICLES } from "@/lib/resources";
import { SITE } from "@/lib/seo";

// Dates are when a page's content last changed, not "now": a lastModified
// that moves on every crawl teaches Google to ignore it.
const GUIDE_DATES: Record<string, string> = {
  "/canvas-planner": "2026-11-07", "/canvas-google-calendar": "2026-11-07", "/canvas-themes": "2026-11-07",
  "/canvas-grade-calculator": "2026-11-07", "/canvas-reminders": "2026-11-07", "/canvas-to-do-list": "2026-11-10",
  "/canvas-calendar": "2026-11-10", "/homework-planner": "2026-11-10", "/mystudylife-alternative": "2026-11-10",
  "/canvas-student-app-alternative": "2026-11-10", "/canvas-alternative": "2026-12-07", "/student-planner-for-canvas": "2026-12-07",
  "/assignment-tracker": "2026-12-07", "/canvas-due-dates": "2026-12-07",
};

export default function sitemap(): MetadataRoute.Sitemap {
  const at = (d: string) => new Date(`${d}T12:00:00Z`);
  return [
    { url: SITE, lastModified: at("2026-12-06"), changeFrequency: "weekly", priority: 1 },
    ...GUIDES.map((g) => ({ url: `${SITE}${g.href}`, lastModified: at(GUIDE_DATES[g.href] ?? "2026-12-01"), changeFrequency: "monthly" as const, priority: g.href === "/canvas-planner" ? 0.9 : 0.8 })),
    { url: `${SITE}/resources`, lastModified: at("2026-12-07"), changeFrequency: "weekly", priority: 0.8 },
    ...ARTICLES.map((a) => ({ url: `${SITE}/resources/${a.slug}`, lastModified: at(a.updated ?? a.published), changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE}/faq`, lastModified: at("2026-12-08"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/chrome-extension`, lastModified: at("2026-12-08"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/creators`, lastModified: at("2026-12-01"), changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE}/signup`, lastModified: at("2026-12-01"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/privacy`, lastModified: at("2026-12-06"), changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/terms`, lastModified: at("2026-12-06"), changeFrequency: "yearly", priority: 0.3 },
  ];
}
