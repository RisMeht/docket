import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { isTestSiteHost } from "@/lib/test-site";

/* Who gets shared tasks and group projects. SiteFlag "shared-projects",
   value JSON { "everyone": false, "emails": [] }. Always on for the test
   site, local dev and the owner's accounts (isAdminEmail). Cached 60 s. */
export const SHARED_FLAG = "shared-projects";
type Flag = { everyone: boolean; emails: string[] };
let cache: { at: number; flag: Flag } | null = null;

async function readFlag(): Promise<Flag> {
  if (cache && Date.now() - cache.at < 60_000) return cache.flag;
  const row = await prisma.siteFlag.findUnique({ where: { key: SHARED_FLAG } }).catch(() => null);
  let flag: Flag = { everyone: false, emails: [] };
  try {
    const v = row ? (JSON.parse(row.value) as Partial<Flag>) : {};
    flag = { everyone: v.everyone === true, emails: Array.isArray(v.emails) ? v.emails.map((e) => String(e).toLowerCase()) : [] };
  } catch {}
  cache = { at: Date.now(), flag };
  return flag;
}

export function sharedAllowed(flag: Flag, emails: (string | null | undefined)[], host: string): boolean {
  const h = host.toLowerCase();
  if (isTestSiteHost(h) || h.startsWith("localhost") || h.startsWith("127.0.0.1")) return true;
  if (flag.everyone) return true;
  const mine = emails.filter(Boolean).map((e) => e!.toLowerCase());
  return mine.some(isAdminEmail) || mine.some((e) => flag.emails.includes(e));
}

export async function sharedAccess(user: { email: string; notificationEmail?: string | null }): Promise<boolean> {
  const host = (await headers()).get("host") ?? "";
  return sharedAllowed(await readFlag(), [user.email, user.notificationEmail], host);
}
