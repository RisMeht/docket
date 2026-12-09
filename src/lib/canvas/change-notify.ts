import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { hasPush, sendPush } from "@/lib/push";
import { loadNotifyPrefs, type NotifyKind } from "@/lib/notify-prefs";
import { queueCanvasEmails } from "@/lib/canvas-email/server";
import type { CanvasEmailKind } from "@/lib/canvas-email/rules";

/* Notifications for what teachers do to a student's work: a grade posted
   or changed, a new assignment, a moved due date, excused, marked missing.
   Compared at sync time against what was stored, so each change notifies
   once (deduped by batchId) and the very first sync never floods. They land
   in the bell and as a push; the bell opens the assignment. */
const MAX_PER_RUN = 8;
const MAX_PUSH = 3;

type Stored = { id: string; canvasId: string; score: number | null; grade: string | null; dueAt: Date | null; excused: boolean; missingFlag: boolean; name?: string; pointsPossible?: number | null };
type Row = { canvasId: string; courseId: string; name: string; score: number | null; grade: string | null; dueAt: Date | null; excused: boolean; missingFlag: boolean; pointsPossible: number | null };

const shortHash = (t: string) => {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

export const changeBatchId = (kind: string, assignmentId: string, token: string | number) => `chg:${kind}:${assignmentId}:${token}`;

export async function notifyAssignmentChanges(userId: string, stored: Stored[], rows: Row[]): Promise<void> {
  // Nothing was stored yet: this is the first sync, not a change.
  if (!stored.length) return;
  const before = new Map(stored.map((s) => [s.canvasId, s]));
  const now = Date.now();
  type Change = { kind: "grade" | "regrade" | "new" | "due" | "excused" | "missing" | "edit"; row: Row; token: string | number };
  const changes: Change[] = [];

  for (const r of rows) {
    const s = before.get(r.canvasId);
    if (!s) {
      if (!r.dueAt || r.dueAt.getTime() > now - 86_400_000) changes.push({ kind: "new", row: r, token: "n" });
      continue;
    }
    if (r.score != null && s.score == null) changes.push({ kind: "grade", row: r, token: r.score });
    else if (r.score != null && s.score != null && r.score !== s.score) changes.push({ kind: "regrade", row: r, token: r.score });
    if (r.dueAt && s.dueAt && r.dueAt.getTime() !== s.dueAt.getTime() && r.dueAt.getTime() > now) changes.push({ kind: "due", row: r, token: r.dueAt.getTime() });
    if (r.excused && !s.excused) changes.push({ kind: "excused", row: r, token: "x" });
    if (r.missingFlag && !s.missingFlag) changes.push({ kind: "missing", row: r, token: "m" });
    // A renamed assignment or new points (emails only, never a ping).
    if ((s.name !== undefined && r.name !== s.name) || (s.pointsPossible !== undefined && r.pointsPossible !== s.pointsPossible)) changes.push({ kind: "edit", row: r, token: `${shortHash(r.name)}-${r.pointsPossible ?? ""}` });
  }
  if (!changes.length) return;

  const [owner, assignments, courses] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    prisma.assignment.findMany({ where: { userId, canvasId: { in: [...new Set(changes.map((c) => c.row.canvasId))] } }, select: { id: true, canvasId: true } }),
    prisma.course.findMany({ where: { id: { in: [...new Set(changes.map((c) => c.row.courseId))] } }, select: { id: true, name: true, courseCode: true } }),
  ]);
  const idOf = new Map(assignments.map((a) => [a.canvasId, a.id]));
  const courseName = new Map(courses.map((c) => [c.id, c.courseCode ?? c.name]));
  const tz = owner?.timezone ?? "America/New_York";
  const fmt = (d: Date) => DateTime.fromJSDate(d).setZone(tz).toFormat("ccc, LLL d 'at' h:mm a");

  const items = changes
    .map((c) => {
      const aid = idOf.get(c.row.canvasId);
      if (!aid) return null;
      const course = courseName.get(c.row.courseId) ?? "your class";
      const r = c.row;
      let title = "";
      let body = "";
      if (c.kind === "grade" || c.kind === "regrade") {
        const pct = r.pointsPossible ? ` (${Math.round(((r.score ?? 0) / r.pointsPossible) * 100)}%)` : "";
        title = c.kind === "grade" ? `Grade posted in ${course}` : `Grade updated in ${course}`;
        body = `${r.name}: ${r.score}${r.pointsPossible ? ` / ${r.pointsPossible}` : ""}${pct}${r.grade && Number.isNaN(Number(r.grade)) ? ` · ${r.grade}` : ""}`;
      } else if (c.kind === "new") {
        title = `New assignment in ${course}`;
        body = `${r.name}${r.dueAt ? ` · due ${fmt(r.dueAt)}` : ""}`;
      } else if (c.kind === "due") {
        title = `Due date changed in ${course}`;
        body = `${r.name} is now due ${fmt(r.dueAt!)}`;
      } else if (c.kind === "edit") {
        title = `Assignment updated in ${course}`;
        body = `${r.name}${r.pointsPossible ? ` · now ${r.pointsPossible} points` : ""}`;
      } else if (c.kind === "excused") {
        title = `Excused in ${course}`;
        body = `${r.name} won't count against you`;
      } else {
        title = `Marked missing in ${course}`;
        body = r.name;
      }
      const pref: NotifyKind = c.kind === "new" ? "newWork" : c.kind === "due" ? "dueChanges" : "grades";
      const email: CanvasEmailKind = c.kind === "new" ? "newWork" : c.kind === "due" ? "due" : c.kind === "excused" || c.kind === "edit" ? "updated" : c.kind === "missing" ? "missing" : "graded";
      return { batchId: changeBatchId(c.kind, aid, c.token), assignmentId: aid, title, body, pref, email, course };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  // Emails have their own settings (and their own dedupe), so they see every change.
  const at = new Date().toISOString();
  await queueCanvasEmails(userId, items.map((i) => ({ key: i.batchId, kind: i.email, title: i.title, body: i.body, course: i.course, path: `/today?assignment=${i.assignmentId}`, at })));
  const { prefs } = await loadNotifyPrefs(userId);
  const wanted = items.filter((i) => prefs[i.pref] && !i.batchId.startsWith("chg:edit:"));
  if (!wanted.length) return;

  const existing = await prisma.adminNotification.findMany({ where: { userId, batchId: { in: wanted.map((i) => i.batchId) } }, select: { batchId: true } });
  const done = new Set(existing.map((e) => e.batchId));
  const fresh = wanted.filter((i) => !done.has(i.batchId)).slice(0, MAX_PER_RUN);
  if (!fresh.length) return;

  await prisma.adminNotification.createMany({ data: fresh.map((i) => ({ userId, batchId: i.batchId, title: i.title, body: i.body })) });
  if (await hasPush(userId)) {
    for (const i of fresh.slice(0, MAX_PUSH)) {
      await sendPush(userId, { title: i.title, body: i.body, url: `/today?assignment=${i.assignmentId}`, tag: i.batchId, kind: i.pref });
    }
  }
}
