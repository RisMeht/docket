import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://docketplanner.me";
  return [
    { url: base, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${base}/canvas-planner`, lastModified: new Date("2026-11-07"), changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/canvas-google-calendar`, lastModified: new Date("2026-11-07"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-themes`, lastModified: new Date("2026-11-07"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-grade-calculator`, lastModified: new Date("2026-11-07"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-reminders`, lastModified: new Date("2026-11-07"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-to-do-list`, lastModified: new Date("2026-11-10"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-calendar`, lastModified: new Date("2026-11-10"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/homework-planner`, lastModified: new Date("2026-11-10"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/mystudylife-alternative`, lastModified: new Date("2026-11-10"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/canvas-student-app-alternative`, lastModified: new Date("2026-11-10"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/signup`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/login`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, lastModified: new Date("2026-10-13"), changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: new Date("2026-10-13"), changeFrequency: "yearly", priority: 0.3 },
  ];
}
