import type { SiteSettings } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Site-wide settings. If the database can't be reached, fall back to the
 * defaults rather than taking public pages (like the homepage) down too. */
export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    return await prisma.siteSettings.upsert({
      where: { id: "singleton" },
      create: { id: "singleton" },
      update: {},
    });
  } catch (err) {
    console.error("getSiteSettings: using defaults", err);
    return { id: "singleton", maintenanceMode: false, maintenanceMessage: null, updatedAt: new Date() } as SiteSettings;
  }
}
