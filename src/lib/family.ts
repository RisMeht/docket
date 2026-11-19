import { randomBytes, timingSafeEqual } from "crypto";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { esc, shell, stats, button, INK, BODY, MUTED, LINE, RED } from "@/lib/email-templates";

/*
 * Family view: a private, read-only page for a parent or guardian, and an
 * optional weekly email. Stored as `family` in the account's settings JSON
 * (User.workspaceEmoji): { key, emails, digest, lastSent, opens }. The link
 * is `/family/<userId>.<key>`; replacing or removing it cuts it off.
 */

export type Family = { key: string; emails: string[]; digest: boolean; lastSent?: string; opens?: string[] };

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function familyFromJson(raw: string | null | undefined): Family | null {
  const f = readJson(raw).family as Partial<Family> | undefined;
  if (!f || typeof f.key !== "string" || !f.key) return null;
  return {
    key: f.key,
    emails: Array.isArray(f.emails) ? f.emails.filter((e): e is string => typeof e === "string").slice(0, 5) : [],
    digest: f.digest === true,
    lastSent: typeof f.lastSent === "string" ? f.lastSent : undefined,
    opens: Array.isArray(f.opens) ? f.opens.filter((e): e is string => typeof e === "string").slice(0, 5) : [],
  };
}

async function write(userId: string, family: Family | null) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  if (family) raw.family = family;
  else delete raw.family;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
}

export async function getFamily(userId: string): Promise<Family | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  return familyFromJson(u?.workspaceEmoji);
}

export async function createFamilyLink(userId: string): Promise<Family> {
  const prev = await getFamily(userId);
  const next: Family = { key: randomBytes(24).toString("base64url"), emails: prev?.emails ?? [], digest: prev?.digest ?? false, opens: [] };
  await write(userId, next);
  return next;
}

export async function updateFamily(userId: string, patch: { emails?: string[]; digest?: boolean }): Promise<Family | null> {
  const f = await getFamily(userId);
  if (!f) return null;
  const next = { ...f, ...(patch.emails ? { emails: patch.emails.slice(0, 5) } : {}), ...(patch.digest !== undefined ? { digest: patch.digest } : {}) };
  await write(userId, next);
  return next;
}

export async function removeFamily(userId: string) {
  await write(userId, null);
}

export async function userForFamilyToken(token: string): Promise<string | null> {
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const userId = token.slice(0, dot);
  const given = token.slice(dot + 1);
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true, isActive: true } });
  const f = familyFromJson(u?.workspaceEmoji);
  if (!u?.isActive || !f) return null;
  const a = Buffer.from(f.key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}

/** Remembers when the page was last looked at (so a student can see it). */
export async function noteFamilyOpen(userId: string) {
  const f = await getFamily(userId);
  if (!f) return;
  const last = f.opens?.[0] ? new Date(f.opens[0]).getTime() : 0;
  if (Date.now() - last < 15 * 60_000) return;
  await write(userId, { ...f, opens: [new Date().toISOString(), ...(f.opens ?? [])].slice(0, 5) });
}

export type FamilySnapshot = {
  name: string;
  timezone: string;
  courses: { id: string; name: string; code: string | null; color: string; grade: string | null; score: number | null }[];
  upcoming: { id: string; name: string; course: string; dueAt: string }[];
  missing: { id: string; name: string; course: string; dueAt: string | null }[];
  graded: { id: string; name: string; course: string; score: number; possible: number | null; at: string }[];
};

/** What a parent sees: grades, what's coming, what's missing, what was
 * graded lately. Read from Docket's own copy, never live from Canvas. */
export async function familySnapshot(userId: string): Promise<FamilySnapshot | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, timezone: true } });
  if (!user) return null;
  const now = new Date();
  const courses = await prisma.course.findMany({
    where: { userId, isActive: true, archived: false },
    select: { id: true, name: true, courseCode: true, color: true, currentGrade: true, currentScore: true },
    orderBy: { name: "asc" },
  });
  const byId = new Map(courses.map((c) => [c.id, c]));
  const rows = await prisma.assignment.findMany({
    where: { userId, deletedAt: null, hidden: false, courseId: { in: courses.map((c) => c.id) }, OR: [{ dueAt: { gte: new Date(now.getTime() - 60 * 86400_000) } }, { dueAt: null }] },
    select: { id: true, name: true, courseId: true, dueAt: true, submissionTypes: true, submissionStatus: true, completedOverride: true, excused: true, missingFlag: true, score: true, pointsPossible: true, canvasUpdatedAt: true, updatedAt: true },
    take: 600,
  });
  const upcoming: FamilySnapshot["upcoming"] = [];
  const missing: FamilySnapshot["missing"] = [];
  const graded: FamilySnapshot["graded"] = [];
  const weekOut = now.getTime() + 7 * 86400_000;
  const twoWeeksAgo = now.getTime() - 14 * 86400_000;
  for (const a of rows) {
    const course = byId.get(a.courseId);
    if (!course) continue;
    const status = classifyAssignment({ ...a, submissionTypes: JSON.parse(a.submissionTypes) as string[] }, user.timezone, now);
    const label = course.courseCode ?? course.name;
    if ((status === "upcoming" || status === "due_today") && a.dueAt && a.dueAt.getTime() <= weekOut) upcoming.push({ id: a.id, name: a.name, course: label, dueAt: a.dueAt.toISOString() });
    if (status === "missing" || status === "overdue") missing.push({ id: a.id, name: a.name, course: label, dueAt: a.dueAt?.toISOString() ?? null });
    const at = (a.canvasUpdatedAt ?? a.updatedAt).getTime();
    if (a.score != null && !a.excused && at >= twoWeeksAgo) graded.push({ id: a.id, name: a.name, course: label, score: a.score, possible: a.pointsPossible, at: new Date(at).toISOString() });
  }
  upcoming.sort((x, y) => x.dueAt.localeCompare(y.dueAt));
  missing.sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
  graded.sort((x, y) => y.at.localeCompare(x.at));
  return {
    name: user.name,
    timezone: user.timezone,
    courses: courses.map((c) => ({ id: c.id, name: c.name, code: c.courseCode, color: c.color, grade: c.currentGrade, score: c.currentScore })),
    upcoming: upcoming.slice(0, 20),
    missing: missing.slice(0, 20),
    graded: graded.slice(0, 12),
  };
}

export function familyDigest(snap: FamilySnapshot, pageUrl: string, appUrl: string): { subject: string; html: string } {
  const first = snap.name.split(" ")[0] || "your student";
  const fmt = (iso: string) => DateTime.fromISO(iso).setZone(snap.timezone).toFormat("ccc, LLL d");
  const row = (l: string, sub: string | null, r: string, bad = false) =>
    `<tr><td style="border-top:1px solid ${LINE};padding:11px 0;"><div style="font-size:15px;line-height:1.35;font-weight:600;color:${INK};">${esc(l)}</div>${sub ? `<div style="margin-top:2px;font-size:13px;color:${MUTED};">${esc(sub)}</div>` : ""}</td><td align="right" style="border-top:1px solid ${LINE};padding:11px 0 11px 12px;font-size:14px;white-space:nowrap;color:${bad ? RED : BODY};">${esc(r)}</td></tr>`;
  const section = (title: string, rows: string[], empty: string) =>
    `<p style="margin:8px 0 8px;font-size:14px;font-weight:650;color:${INK};">${esc(title)}</p>${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">${rows.join("")}</table>` : `<p style="margin:0 0 20px;font-size:14px;color:${MUTED};">${esc(empty)}</p>`}`;
  const hero = stats([
    { value: snap.upcoming.length, label: "Due this week" },
    { value: snap.missing.length, label: "Missing", color: RED },
    { value: snap.graded.length, label: "Graded lately" },
  ]);
  const body = [
    section("Grades", snap.courses.map((c) => row(c.code ?? c.name, c.code ? c.name : null, c.grade ? `${c.grade}${c.score != null ? ` · ${c.score.toFixed(1)}%` : ""}` : c.score != null ? `${c.score.toFixed(1)}%` : "No grade yet")), "No classes yet."),
    section("Missing", snap.missing.map((a) => row(a.name, a.course, a.dueAt ? `Was due ${fmt(a.dueAt)}` : "Missing", true)), "Nothing missing."),
    section("Due this week", snap.upcoming.map((a) => row(a.name, a.course, fmt(a.dueAt))), "Nothing due this week."),
    section("Recently graded", snap.graded.map((a) => row(a.name, a.course, `${a.score}${a.possible ? ` / ${a.possible}` : ""}`)), "Nothing graded lately."),
    button("See the full picture", pageUrl),
  ].join("");
  return {
    subject: `${first}'s week: ${snap.missing.length ? `${snap.missing.length} missing, ` : ""}${snap.upcoming.length} due`,
    html: shell({
      preheader: `${snap.missing.length} missing, ${snap.upcoming.length} due this week`,
      title: `${first}'s week`,
      subtitle: `Grades and due dates from Canvas, as of this morning.`,
      hero,
      body,
      appUrl,
      why: `You're getting this because ${first} shared their Docket with you. They can turn it off in Docket.`,
    }),
  };
}
