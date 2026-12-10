import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { isTestSiteHost } from "@/lib/test-site";

/* Who sees the Holiday event (lib/rewards/holiday-event.ts). SiteFlag "holiday-event",
   value JSON { "everyone": false, "emails": ["someone@school.org"] }.
   Always on for the test site (and local dev) and the owner's and test
   accounts (isAdminEmail); everyone else only once the flag says so. Cached 60 s. */

export const EVENT_FLAG = "holiday-event";
type Flag = { everyone: boolean; emails: string[] };
let cache: { at: number; flag: Flag } | null = null;

async function readFlag(): Promise<Flag> {
  if (cache && Date.now() - cache.at < 60_000) return cache.flag;
  const row = await prisma.siteFlag.findUnique({ where: { key: EVENT_FLAG } }).catch(() => null);
  let flag: Flag = { everyone: false, emails: [] };
  try {
    const v = row ? (JSON.parse(row.value) as Partial<Flag>) : {};
    flag = { everyone: v.everyone === true, emails: Array.isArray(v.emails) ? v.emails.map((e) => String(e).toLowerCase()) : [] };
  } catch {}
  cache = { at: Date.now(), flag };
  return flag;
}

/** Pure check (tests): the flag, the owner, the test site. */
export function eventAllowed(flag: Flag, emails: (string | null | undefined)[], host: string): boolean {
  const h = host.toLowerCase();
  if (isTestSiteHost(h) || h.startsWith("localhost") || h.startsWith("127.0.0.1")) return true;
  if (flag.everyone) return true;
  const mine = emails.filter(Boolean).map((e) => e!.toLowerCase());
  return mine.some(isAdminEmail) || mine.some((e) => flag.emails.includes(e));
}

export async function eventAccess(user: { email: string; notificationEmail?: string | null }): Promise<boolean> {
  const host = (await headers()).get("host") ?? "";
  return eventAllowed(await readFlag(), [user.email, user.notificationEmail], host);
}
