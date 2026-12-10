import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { siteUrl } from "@/lib/site-url";
import { isEmailConfigured, safeError, sendUpdateEmail, unsubscribeToken } from "@/lib/email";
import { activeProvider, pacing } from "@/lib/email-transport";
import { DEFAULT_PREFS, enqueue, plan, prefsFrom, stateFrom, subjectFor, undoFailed, type CanvasEmailItem, type CanvasEmailKind, type CanvasEmailPrefs, type CanvasEmailState, type Outgoing } from "@/lib/canvas-email/rules";
import { canvasEmailHtml } from "@/lib/canvas-email/template";

/* The server half of Canvas emails. Nothing here sends unless the
   "canvas-emails" SiteFlag lets this student in. With no flag row, only the
   owner's account (ADMIN_EMAIL) gets them.

   Flag value (JSON): { "everyone": false, "emails": ["someone@school.org"] }
   State per student: SiteFlag "cemail:<userId>" (queue, dedupe, counts).
   Prefs per student: User.workspaceEmoji JSON, key "canvasEmail". */

export const FLAG_KEY = "canvas-emails";
const stateKey = (userId: string) => `cemail:${userId}`;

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
    const before = await readState(userId);
    const state = enqueue(before, items, prefs);
    const added = state.queue.length - before.queue.length;
    if (added > 0) console.log(`[canvas-email] queued ${added} for user ${userId}`);
    await flush(u, prefs, state);
  } catch (err) {
    console.error(`[canvas-email] queue failed for user ${userId}: ${safeError(err instanceof Error ? err.message : String(err))}`);
  }
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Space sends out to suit the provider (Gmail SMTP: one at a time). The
 * old back-to-back loop hit Resend's rate limit and failed every email in
 * the Dec 9 evening tick. */
const gap = () => pacing(activeProvider() ?? "smtp").pauseMs;

async function flush(u: Owner, prefs: CanvasEmailPrefs, state: CanvasEmailState): Promise<number> {
  // No provider on this server (a preview without email set up): leave the
  // queue exactly as it is for a server that can send.
  if (!isEmailConfigured()) {
    if (state.queue.length) await writeState(u.id, state);
    return 0;
  }
  const to = recipient(u);
  const { send, state: next } = plan(state, prefs, new Date(), u.timezone);
  const failed: Outgoing[] = [];
  let sent = 0;
  if (to) {
    for (const [i, o] of send.entries()) {
      if (i) await pause(gap());
      const r = await sendUpdateEmail({ to, subject: subjectFor(o), html: canvasEmailHtml(o, { appUrl: siteUrl(), unsubscribe: canvasUnsubscribeUrl(u.id), tz: u.timezone }), userId: u.id, unsubscribe: canvasUnsubscribeUrl(u.id) });
      if (r.ok) {
        sent++;
        console.log(`[canvas-email] sent ${o.type} (${o.items.length} items) for user ${u.id}`);
      } else failed.push(o);
    }
  } else if (send.length) {
    console.warn(`[canvas-email] user ${u.id} has no address to send to`);
  }
  // A failed send keeps its items and gives back its slot; nothing is sent twice.
  await writeState(u.id, undoFailed(state, next, failed));
  return sent;
}

/** Sends anything this student has waiting (held by quiet hours, the
 * burst gap or the digest hour). Called when their app or extension syncs,
 * so emails don't depend on the GitHub tick, which GitHub often skips.
 * Never throws; costs one small read when nothing is queued. */
export async function flushCanvasEmailsFor(userId: string): Promise<void> {
  try {
    const row = await prisma.siteFlag.findUnique({ where: { key: stateKey(userId) } });
    if (!row) return;
    const state = stateFrom((() => { try { return JSON.parse(row.value); } catch { return null; } })());
    if (!state.queue.length) return;
    const u = await prisma.user.findUnique({ where: { id: userId }, select: ownerSelect });
    if (!u || !flagAllows(await readFlag(), [u.email, u.notificationEmail])) return;
    await flush(u, prefsOf(u), state);
  } catch (err) {
    console.error(`[canvas-email] flush failed for user ${userId}: ${safeError(err instanceof Error ? err.message : String(err))}`);
  }
}

/** The tick and the evening cron: sends held instant emails and the daily
 * digests, paced, inside a time budget (whoever doesn't fit goes next run). */
export async function flushCanvasEmails(budgetMs = 120_000): Promise<{ users: number; sent: number }> {
  const started = Date.now();
  const flag = await readFlag();
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: "cemail:" } } });
  let users = 0;
  let sent = 0;
  for (const row of rows) {
    if (Date.now() - started > budgetMs) break;
    const state = stateFrom((() => { try { return JSON.parse(row.value); } catch { return null; } })());
    if (!state.queue.length) continue;
    const u = await prisma.user.findUnique({ where: { id: row.key.slice(7) }, select: ownerSelect });
    if (!u || !flagAllows(flag, [u.email, u.notificationEmail])) continue;
    const n = await flush(u, prefsOf(u), state);
    users++;
    sent += n;
    if (n) await pause(gap());
  }
  console.log(`[canvas-email] flush: ${users} students with mail waiting, ${sent} emails sent`);
  return { users, sent };
}

/* ------------------------------------------------- admin test emails */

export type TestResult = { kind: CanvasEmailKind | "digest"; ok: boolean; id?: string; error?: string; sample: boolean };

/** One email of each kind, plus a digest, built from this account's real
 * Canvas data, sent only to this account's own address. Skips the queue,
 * quiet hours and the daily cap, and changes no state. Admin only (the
 * route checks). A kind with nothing real to show uses a labeled sample. */
export async function sendCanvasEmailTests(userId: string): Promise<{ to: string | null; provider: string | null; results: TestResult[] }> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: ownerSelect });
  const to = u ? recipient(u) : null;
  if (!u || !to) return { to: null, provider: activeProvider(), results: [] };
  const at = new Date().toISOString();
  const tz = u.timezone;
  const fmt = (d: Date) => d.toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const cname = (c: { courseCode: string | null; name: string }) => c.courseCode ?? c.name;
  const base = { userId, deletedAt: null, hidden: false } as const;
  const sel = { id: true, name: true, dueAt: true, score: true, pointsPossible: true, course: { select: { name: true, courseCode: true } } } as const;
  const [graded, upcoming, newest, missing, ann, comment] = await Promise.all([
    prisma.assignment.findFirst({ where: { ...base, score: { not: null } }, orderBy: { updatedAt: "desc" }, select: sel }),
    prisma.assignment.findFirst({ where: { ...base, dueAt: { gt: new Date() } }, orderBy: { dueAt: "asc" }, select: sel }),
    prisma.assignment.findFirst({ where: { ...base }, orderBy: { createdAt: "desc" }, select: sel }),
    prisma.assignment.findFirst({ where: { ...base, OR: [{ missingFlag: true }, { dueAt: { lt: new Date() }, submittedAt: null, score: null }] }, orderBy: { dueAt: "desc" }, select: sel }),
    prisma.discussionTopic.findFirst({ where: { userId, isAnnouncement: true, deletedAt: null }, orderBy: { postedAt: "desc" }, select: { title: true, message: true, course: { select: { name: true, courseCode: true } } } }),
    prisma.adminNotification.findFirst({ where: { userId, batchId: { startsWith: "comment:" } }, orderBy: { createdAt: "desc" }, select: { title: true, body: true } }),
  ]);
  const any = graded ?? upcoming ?? newest;
  const item = (kind: CanvasEmailKind, a: typeof any, title: string, body: string, sample = false) => ({
    sample: sample || !a,
    item: { key: `test:${kind}:${at}`, kind, title, body, course: a ? cname(a.course) : "Your class", path: a ? `/today?assignment=${a.id}` : "/today", at } satisfies CanvasEmailItem,
  });
  const pct = (a: NonNullable<typeof graded>) => (a.pointsPossible ? ` (${Math.round(((a.score ?? 0) / a.pointsPossible) * 100)}%)` : "");
  const { plainSnippet } = await import("@/lib/canvas-email/rules");
  const built = [
    graded ? item("graded", graded, `Grade posted in ${cname(graded.course)}`, `${graded.name}: ${graded.score}${graded.pointsPossible ? ` / ${graded.pointsPossible}` : ""}${pct(graded)}`) : item("graded", any, "Grade posted in your class", "Sample: no graded work yet", true),
    ann ? { sample: false, item: { key: `test:announcement:${at}`, kind: "announcement" as const, title: `${cname(ann.course)}: ${ann.title}`, body: plainSnippet(ann.message ?? "", 280) || ann.title, course: cname(ann.course), path: "/inbox", at } } : item("announcement", any, "Announcement in your class", "Sample: no announcements yet", true),
    upcoming?.dueAt ? item("due", upcoming, `Due date changed in ${cname(upcoming.course)}`, `${upcoming.name} is now due ${fmt(upcoming.dueAt)}`) : item("due", any, "Due date changed", "Sample: nothing upcoming", true),
    newest ? item("newWork", newest, `New assignment in ${cname(newest.course)}`, `${newest.name}${newest.dueAt ? ` · due ${fmt(newest.dueAt)}` : ""}`) : item("newWork", any, "New assignment", "Sample", true),
    newest ? item("updated", newest, `Assignment updated in ${cname(newest.course)}`, `${newest.name}${newest.pointsPossible ? ` · now ${newest.pointsPossible} points` : ""}`) : item("updated", any, "Assignment updated", "Sample", true),
    comment ? item("comment", any, comment.title, comment.body) : item("comment", any, "Your teacher commented", "Sample: no teacher comments found yet", true),
    missing ? item("missing", missing, `Marked missing in ${cname(missing.course)}`, missing.name) : item("missing", any, "Marked missing", "Sample: nothing missing", true),
  ];
  const outgoing: { kind: TestResult["kind"]; sample: boolean; o: Outgoing }[] = [
    ...built.map((b) => ({ kind: b.item.kind, sample: b.sample, o: { type: "instant" as const, items: [b.item] } })),
    { kind: "digest", sample: built.some((b) => b.sample), o: { type: "digest", items: built.map((b) => b.item) } },
  ];
  const results: TestResult[] = [];
  for (const [i, x] of outgoing.entries()) {
    if (i) await pause(gap());
    const r = await sendUpdateEmail({ to, subject: `[Test] ${subjectFor(x.o)}`, html: canvasEmailHtml(x.o, { appUrl: siteUrl(), unsubscribe: canvasUnsubscribeUrl(u.id), tz }), userId: u.id, unsubscribe: canvasUnsubscribeUrl(u.id) });
    results.push(r.ok ? { kind: x.kind, ok: true, id: r.id, sample: x.sample } : { kind: x.kind, ok: false, error: safeError(r.error), sample: x.sample });
  }
  console.log(`[canvas-email] test emails for user ${userId}: ${results.filter((r) => r.ok).length}/${results.length} accepted`);
  return { to, provider: activeProvider(), results };
}
