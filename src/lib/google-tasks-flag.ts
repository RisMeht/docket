import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { parseRollout } from "@/lib/rollouts";

/* Google Tasks import, behind the "google-tasks" SiteFlag until Google
   verifies the app (unverified apps show students a scary warning screen).
   OFF for everyone except the owner's account (ADMIN_EMAIL) and anyone the
   flag's email list names; Admin > Site > Switches turns it on for everyone.
   Owner: Rishaan. Added 2026-12-16. Remove once Google has verified the app
   and it's on for everyone. */

export const GOOGLE_TASKS_FLAG = "google-tasks";

let cache: { at: number; value: string | null } | null = null;

export async function googleTasksAllowed(user: { email: string; notificationEmail?: string | null }): Promise<boolean> {
  if (!cache || Date.now() - cache.at > 60_000) {
    const row = await prisma.siteFlag.findUnique({ where: { key: GOOGLE_TASKS_FLAG } }).catch(() => null);
    cache = { at: Date.now(), value: row?.value ?? null };
  }
  return googleTasksFlagAllows(cache.value, [user.email, user.notificationEmail]);
}

/** Pure, for tests: everyone on, the owner, or a listed email. */
export function googleTasksFlagAllows(value: string | null | undefined, emails: (string | null | undefined)[]): boolean {
  const flag = parseRollout(value);
  if (flag.everyone) return true;
  const mine = emails.filter(Boolean).map((e) => e!.toLowerCase());
  return mine.includes(ADMIN_EMAIL) || mine.some((e) => flag.emails.includes(e));
}
