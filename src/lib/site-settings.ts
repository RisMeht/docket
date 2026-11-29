import type { SiteSettings } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

export const SITE_SETTINGS_TAG = "site-settings";

const DEFAULTS = (): SiteSettings => ({ id: "singleton", maintenanceMode: false, maintenanceMessage: null, updatedAt: new Date(0) });

/** Straight from the database, creating the singleton row if it's missing.
 * Admin screens use this; everything else uses the cached getSiteSettings. */
export async function loadSiteSettings(): Promise<SiteSettings> {
  return prisma.siteSettings.upsert({ where: { id: "singleton" }, create: { id: "singleton" }, update: {} });
}

// The homepage and every app/setup layout render read this, so uncached it
// was a database query (and a write) on every page view, crawler hit and
// link preview, which kept Neon from ever scaling to zero. It's cached for
// 10 minutes and the admin PATCH expires it at once.
const cached = unstable_cache(
  async () => (await prisma.siteSettings.findUnique({ where: { id: "singleton" } })) ?? DEFAULTS(),
  ["site-settings"],
  { revalidate: 600, tags: [SITE_SETTINGS_TAG] }
);

/** Site-wide settings. If the database can't be reached, fall back to the
 * defaults rather than taking public pages (like the homepage) down too. */
export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const s = await cached();
    return { ...s, updatedAt: new Date(s.updatedAt) };
  } catch (err) {
    console.error("getSiteSettings: using defaults", err);
    return DEFAULTS();
  }
}
