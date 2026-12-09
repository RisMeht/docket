import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { siteUrl } from "@/lib/site-url";
import { sendUpdateEmail, unsubscribeToken } from "@/lib/email";
import { DEFAULT_PREFS, enqueue, plan, prefsFrom, stateFrom, subjectFor, type CanvasEmailItem, type CanvasEmailPrefs, type CanvasEmailState } from "@/lib/canvas-email/rules";
import { canvasEmailHtml } from "@/lib/canvas-email/template";

/* The server half of Canvas emails. Nothing here sends unless the
   "canvas-emails" SiteFlag lets this student in. With no flag row, only the
   owner's account (ADMIN_EMAIL) gets them.

   Flag value (JSON): { "everyone": false, "emails": ["someone@school.org"] }
   State per student: SiteFlag "cemail:<userId>" (queue, dedupe, counts).
   Prefs per student: User.workspaceEmoji JSON, key "canvasEmail". */

export const FLAG_KEY = "canvas-emails";
const stateKey = (userId: string) => `cemail:${userId}`;
const FROM = "Docket <noreply@docketplanner.me>";

type Flag = { everyone: boolean; emails: string[] };
let flagCache: { at: number; flag: Flag } | null = null;

export async function readFlag(): Promise<Flag> {
  if (flagCache && Date.now() - flagCache.at < 60_000) return flagCache.flag;
  const row = await prisma.siteFlag.findUnique({ where: { key: FLAG_KEY } }).catch(() => null);
  let flag: Flag = { everyone: false, emails: [] };
  try {
    const v = row ? (JSON.parse(row.value) as Partial<Flag>) : {};
    flag = { everyone: v.everyone === true, emails: Array.isArray(v.emails) ? v.emails.map((e) => String(e).toLowerCase()) : [] };
  } catch {}
  flagCache = { at: Date.now(), flag };
  return flag;
}

export function flagAllows(flag: Flag, emails: (string | null | undefined)[]): boolean {
  if (flag.everyone) return true;
  const mine = emails.filter(Boolean).map((e) => e!.toLowerCase());
  return mine.includes(ADMIN_EMAIL) || mine.some((e) => flag.emails.includes(e));
}

type Owner = { id: string; email: string; notificationEmail: string | null; timezone: string; workspaceEmoji: string | null };
const ownerSelect = { id: true, email: true, notificationEmail: true, timezone: true, workspaceEmoji: true } as const;

function rawPrefs(workspaceEmoji: string | null): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(workspaceEmoji ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const prefsOf = (u: Pick<Owner, "workspaceEmoji">) => prefsFrom(rawPrefs(u.workspaceEmoji).canvasEmail);

export async function canvasEmailAccess(userId: string): Promise<{ enabled: boolean; prefs: CanvasEmailPrefs; to: string | null }> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: ownerSelect });
  if (!u) return { enabled: false, prefs: DEFAULT_PREFS, to: null };
  return { enabled: flagAllows(await readFlag(), [u.email, u.notificationEmail]), prefs: prefsOf(u), to: recipient(u) };
}

export async function saveCanvasEmailPrefs(userId: string, patch: Partial<CanvasEmailPrefs>): Promise<CanvasEmailPrefs> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = rawPrefs(u?.workspaceEmoji ?? null);
  const cur = prefsFrom(raw.canvasEmail);
  const next = prefsFrom({ ...cur, ...patch, kinds: { ...cur.kinds, ...(patch.kinds ?? {}) } });
  raw.canvasEmail = next;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: JSON.stringify(raw) } });
  return next;
}

function recipient(u: Pick<Owner, "email" | "notificationEmail">): string | null {
  const to = u.notificationEmail || u.email;
  return to && !to.endsWith("@docket.local") ? to : null;
}

export function canvasUnsubscribeUrl(userId: string): string {
  return `${siteUrl()}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}&s=canvas`;
}

async function readState(userId: string): Promise<CanvasEmailState> {
  const row = await prisma.siteFlag.findUnique({ where: { key: stateKey(userId) } }).catch(() => null);
  try {
    return stateFrom(row ? JSON.parse(row.value) : null);
  } catch {
    return stateFrom(null);
  }
}

async function writeState(userId: string, s: CanvasEmailState) {
  const value = JSON.stringify(s);
  await prisma.siteFlag.upsert({ where: { key: stateKey(userId) }, create: { key: stateKey(userId), value }, update: { value } });
}

/** Called from the Canvas sync with whatever changed. Never throws. */
export async function queueCanvasEmails(userId: string, items: CanvasEmailItem[]): Promise<void> {
  if (!items.length) return;
  try {
    const flag = await readFlag();
    const u = await prisma.user.findUnique({ where: { id: userId }, select: ownerSelect });
    if (!u || !flagAllows(flag, [u.email, u.notificationEmail])) return;
    const prefs = prefsOf(u);
    const state = enqueue(await readState(userId), items, prefs);
    await flush(u, prefs, state);
  } catch (err) {
    console.error("[canvas-email] queue failed", err);
  }
}

async function flush(u: Owner, prefs: CanvasEmailPrefs, state: CanvasEmailState) {
  const to = recipient(u);
  const { send, state: next } = plan(state, prefs, new Date(), u.timezone);
  const failed: CanvasEmailItem[] = [];
  if (to) {
    for (const o of send) {
      const ok = await sendUpdateEmail({ to, subject: subjectFor(o), html: canvasEmailHtml(o, { appUrl: siteUrl(), unsubscribe: canvasUnsubscribeUrl(u.id), tz: u.timezone }), userId: u.id, unsubscribe: canvasUnsubscribeUrl(u.id), from: FROM });
      if (!ok) failed.push(...o.items);
    }
  }
  // A failed send keeps its items for the next try; nothing is sent twice.
  await writeState(u.id, failed.length ? { ...next, queue: [...failed, ...next.queue] } : next);
}

/** The tick cron: sends held instant emails and the daily digests. */
export async function flushCanvasEmails(): Promise<number> {
  const flag = await readFlag();
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: "cemail:" } } });
  let n = 0;
  for (const row of rows) {
    const state = stateFrom((() => { try { return JSON.parse(row.value); } catch { return null; } })());
    if (!state.queue.length) continue;
    const u = await prisma.user.findUnique({ where: { id: row.key.slice(7) }, select: ownerSelect });
    if (!u || !flagAllows(flag, [u.email, u.notificationEmail])) continue;
    await flush(u, prefsOf(u), state);
    n++;
  }
  return n;
}
