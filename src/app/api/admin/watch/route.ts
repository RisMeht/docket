import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

/*
 * The owner's Watch room: who is in Docket this minute and what everyone
 * has been doing, as one feed. With ?u=<id>, one student's live session:
 * the pages they opened today (with time on each), what they got done and
 * what their Docket looks like right now.
 *
 * Only data Docket already keeps (page opens, activity, work). Private
 * content stays private: task and note titles are never shown here.
 */

// Tabs beat every 5 minutes, so "here" means seen in the last 11 (the same
// window the rest of the dashboard uses).
const ONLINE_MS = 11 * 60_000;
const HOUR = 3600_000;

export type FeedKind = "page" | "signup" | "login" | "done" | "submitted" | "task" | "task-done" | "note" | "bug" | "reply" | "sync-error" | "ai";
export type FeedItem = { at: string; kind: FeedKind; userId: string; name: string; text: string; path?: string };

async function floor() {
  const tabs = await prisma.tabPresence.findMany({ where: { lastSeenAt: { gte: new Date(Date.now() - ONLINE_MS) } }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { lastSeenAt: "desc" } });
  const byUser = new Map<string, { userId: string; name: string; email: string; tabs: { path: string; idle: boolean; device: string | null; since: string; lastSeenAt: string }[] }>();
  for (const t of tabs) {
    const p = byUser.get(t.userId) ?? { userId: t.userId, name: t.user.name, email: t.user.email, tabs: [] };
    p.tabs.push({ path: t.path, idle: t.idle, device: t.device, since: t.startedAt.toISOString(), lastSeenAt: t.lastSeenAt.toISOString() });
    byUser.set(t.userId, p);
  }
  const people = [...byUser.values()];
  // Pages each person opened this visit (since their earliest open tab).
  const ready = await adminTablesReady();
  const withTrail = await Promise.all(
    people.map(async (p) => {
      const since = new Date(p.tabs.reduce((a, t) => (t.since < a ? t.since : a), p.tabs[0].since));
      const views = ready ? await prisma.pageView.findMany({ where: { userId: p.userId, at: { gte: since } }, orderBy: { at: "asc" }, select: { path: true }, take: 40 }) : [];
      return { ...p, active: p.tabs.some((t) => !t.idle), since: since.toISOString(), trail: views.map((v) => v.path) };
    })
  );
  return withTrail.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

async function feed(hours: number): Promise<FeedItem[]> {
  const since = new Date(Date.now() - hours * HOUR);
  const week = new Date(Date.now() - 7 * 24 * HOUR);
  const ready = await adminTablesReady();
  const [pages, signups, logins, done, submitted, tasks, tasksDone, notes, bugs, replies, syncErrors] = await Promise.all([
    ready ? prisma.pageView.findMany({ where: { at: { gte: since } }, orderBy: { at: "desc" }, take: 250, select: { userId: true, path: true, at: true } }) : [],
    prisma.user.findMany({ where: { createdAt: { gte: week } }, select: { id: true, createdAt: true } }),
    prisma.user.findMany({ where: { lastLoginAt: { gte: since } }, select: { id: true, lastLoginAt: true, lastLoginMethod: true } }),
    prisma.assignment.findMany({ where: { completedAt: { gte: since } }, orderBy: { completedAt: "desc" }, take: 80, select: { userId: true, name: true, completedAt: true, course: { select: { name: true } } } }),
    prisma.assignment.findMany({ where: { submittedAt: { gte: since } }, orderBy: { submittedAt: "desc" }, take: 80, select: { userId: true, name: true, submittedAt: true, course: { select: { name: true } } } }),
    prisma.task.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 60, select: { userId: true, createdAt: true } }),
    prisma.task.findMany({ where: { completedAt: { gte: since } }, orderBy: { completedAt: "desc" }, take: 60, select: { userId: true, completedAt: true } }),
    prisma.note.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 40, select: { userId: true, createdAt: true } }),
    prisma.bugReport.findMany({ where: { createdAt: { gte: week } }, orderBy: { createdAt: "desc" }, take: 20, select: { userId: true, createdAt: true, message: true } }),
    ready ? prisma.adminMessage.findMany({ where: { fromAdmin: false, createdAt: { gte: week } }, orderBy: { createdAt: "desc" }, take: 20, select: { userId: true, createdAt: true, body: true } }) : [],
    prisma.syncLog.findMany({ where: { status: "error", startedAt: { gte: since } }, orderBy: { startedAt: "desc" }, take: 20, select: { userId: true, startedAt: true, errorMessage: true } }),
  ]);
  const ids = new Set<string>([...pages, ...done, ...submitted, ...tasks, ...tasksDone, ...notes, ...bugs, ...replies, ...syncErrors].map((r) => r.userId));
  for (const u of [...signups, ...logins]) ids.add(u.id);
  const users = await prisma.user.findMany({ where: { id: { in: [...ids] } }, select: { id: true, name: true } });
  const name = new Map(users.map((u) => [u.id, u.name]));
  const item = (userId: string, at: Date | null, kind: FeedKind, text: string, path?: string): FeedItem => ({ userId, name: name.get(userId) ?? "Someone", at: (at ?? new Date(0)).toISOString(), kind, text, path });
  const out: FeedItem[] = [
    ...pages.map((p) => item(p.userId, p.at, "page", "opened", p.path)),
    ...signups.map((u) => item(u.id, u.createdAt, "signup", "signed up")),
    ...logins.map((u) => item(u.id, u.lastLoginAt, "login", u.lastLoginMethod ? `logged in with ${u.lastLoginMethod}` : "logged in")),
    ...done.map((a) => item(a.userId, a.completedAt, "done", `finished ${a.name}${a.course ? ` · ${a.course.name}` : ""}`)),
    ...submitted.map((a) => item(a.userId, a.submittedAt, "submitted", `turned in ${a.name}${a.course ? ` · ${a.course.name}` : ""}`)),
    ...tasks.map((t) => item(t.userId, t.createdAt, "task", "added a task")),
    ...tasksDone.map((t) => item(t.userId, t.completedAt, "task-done", "checked off a task")),
    ...notes.map((n) => item(n.userId, n.createdAt, "note", "wrote a note")),
    ...bugs.map((b) => item(b.userId, b.createdAt, "bug", `sent feedback: ${b.message.slice(0, 120)}`)),
    ...replies.map((m) => item(m.userId, m.createdAt, "reply", `replied to you: ${m.body.slice(0, 120)}`)),
    ...syncErrors.map((s) => item(s.userId, s.startedAt, "sync-error", `Canvas sync failed${s.errorMessage ? `: ${s.errorMessage.slice(0, 100)}` : ""}`)),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
}

/** One student, live: today's trail, what they did, and their Docket now. */
async function spectate(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, timezone: true, lastActiveAt: true, lastPath: true, createdAt: true, totalActiveMinutes: true } });
  if (!u) return null;
  const start = DateTime.now().setZone(u.timezone || "America/New_York").startOf("day").toJSDate();
  const now = new Date();
  const ready = await adminTablesReady();
  const [tabs, views, day, ai, done, submitted, tasksDone, tasksAdded, due, missing, courses] = await Promise.all([
    prisma.tabPresence.findMany({ where: { userId, lastSeenAt: { gte: new Date(Date.now() - ONLINE_MS) } }, select: { path: true, idle: true, device: true, startedAt: true, lastSeenAt: true } }),
    ready ? prisma.pageView.findMany({ where: { userId, at: { gte: start } }, orderBy: { at: "asc" }, take: 300, select: { path: true, at: true, device: true } }) : [],
    prisma.userActivityDay.findUnique({ where: { userId_day: { userId, day: now.toISOString().slice(0, 10) } } }),
    ready ? prisma.aiUsage.findUnique({ where: { userId_day: { userId, day: now.toISOString().slice(0, 10) } } }).catch(() => null) : null,
    prisma.assignment.findMany({ where: { userId, completedAt: { gte: start } }, select: { name: true, completedAt: true, course: { select: { name: true } } }, orderBy: { completedAt: "asc" } }),
    prisma.assignment.findMany({ where: { userId, submittedAt: { gte: start } }, select: { name: true, submittedAt: true, course: { select: { name: true } } }, orderBy: { submittedAt: "asc" } }),
    prisma.task.count({ where: { userId, completedAt: { gte: start } } }),
    prisma.task.count({ where: { userId, createdAt: { gte: start } } }),
    prisma.assignment.findMany({ where: { userId, deletedAt: null, hidden: false, completedAt: null, dueAt: { gte: now, lte: new Date(Date.now() + 7 * 24 * HOUR) } }, orderBy: { dueAt: "asc" }, take: 8, select: { name: true, dueAt: true, submissionStatus: true, course: { select: { name: true, color: true } } } }),
    prisma.assignment.count({ where: { userId, deletedAt: null, hidden: false, completedAt: null, completedOverride: { not: true }, OR: [{ missingFlag: true }, { dueAt: { lt: now, gte: new Date(Date.now() - 30 * 24 * HOUR) }, submissionStatus: { in: ["unsubmitted"] } }] } }),
    prisma.course.findMany({ where: { userId, isActive: true, archived: false }, select: { name: true, color: true, currentGrade: true, currentScore: true }, orderBy: { name: "asc" } }),
  ]);
  const online = tabs.length > 0;
  // Time on each page: until the next page, capped at 30 minutes; the last
  // one runs to now while they're still here.
  const trail = views.map((v, i) => {
    const next = views[i + 1]?.at ?? (online ? now : null);
    const ms = next ? Math.min(next.getTime() - v.at.getTime(), 30 * 60_000) : null;
    return { path: v.path, at: v.at.toISOString(), device: v.device, seconds: ms == null ? null : Math.round(ms / 1000), current: online && i === views.length - 1 };
  });
  return {
    user: { id: u.id, name: u.name, email: u.email, timezone: u.timezone, lastActiveAt: u.lastActiveAt, lastPath: u.lastPath, createdAt: u.createdAt, totalActiveMinutes: u.totalActiveMinutes },
    online,
    tabs: tabs.map((t) => ({ ...t, startedAt: t.startedAt.toISOString(), lastSeenAt: t.lastSeenAt.toISOString() })),
    today: {
      minutes: day?.activeMinutes ?? 0,
      opens: day?.opens ?? 0,
      ai: ai?.requests ?? 0,
      tasksDone,
      tasksAdded,
      done: done.map((a) => ({ name: a.name, course: a.course?.name ?? null, at: a.completedAt })),
      submitted: submitted.map((a) => ({ name: a.name, course: a.course?.name ?? null, at: a.submittedAt })),
    },
    trail,
    docket: { due: due.map((a) => ({ name: a.name, dueAt: a.dueAt, status: a.submissionStatus, course: a.course?.name ?? null, color: a.course?.color ?? null })), missing, courses },
  };
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const u = request.nextUrl.searchParams.get("u");
    if (u) {
      const s = await spectate(u);
      return s ? NextResponse.json(s) : NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const hours = Math.min(168, Math.max(1, Number(request.nextUrl.searchParams.get("hours") ?? 24) || 24));
    const [people, items] = await Promise.all([floor(), feed(hours)]);
    return NextResponse.json({ people, feed: items, at: new Date().toISOString() });
  } catch (err) {
    return handleApiError(err);
  }
}
