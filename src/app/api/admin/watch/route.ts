import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

/*
 * The owner's Watch room: who is in Docket this minute (by name) and a feed
 * of what's been happening. With ?u=<id>, one student's day in numbers.
 *
 * Privacy line (Nov 11, agreed with Rishaan): no grades, no assignment or
 * class names, no task or note titles, and no page-by-page trail of what
 * someone opened. Only presence, counts and messages students chose to send.
 */

// Tabs beat every 5 minutes, so "here" means seen in the last 11 (the same
// window the rest of the dashboard uses).
const ONLINE_MS = 11 * 60_000;

export type FeedKind = "signup" | "login" | "done" | "submitted" | "task" | "task-done" | "note" | "bug" | "reply" | "sync-error";
export type FeedItem = { at: string; kind: FeedKind; userId: string; name: string; text: string };

async function floor() {
  const tabs = await prisma.tabPresence.findMany({ where: { lastSeenAt: { gte: new Date(Date.now() - ONLINE_MS) } }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { lastSeenAt: "desc" } });
  const byUser = new Map<string, { userId: string; name: string; email: string; active: boolean; mobile: boolean; tabs: number; since: string }>();
  for (const t of tabs) {
    const p = byUser.get(t.userId) ?? { userId: t.userId, name: t.user.name, email: t.user.email, active: false, mobile: false, tabs: 0, since: t.startedAt.toISOString() };
    p.tabs += 1;
    if (!t.idle) p.active = true;
    if (t.device === "mobile") p.mobile = true;
    if (t.startedAt.toISOString() < p.since) p.since = t.startedAt.toISOString();
    byUser.set(t.userId, p);
  }
  return [...byUser.values()].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

async function feed(hours: number): Promise<FeedItem[]> {
  const since = new Date(Date.now() - hours * 3600_000);
  const week = new Date(Date.now() - 7 * 86400_000);
  const ready = await adminTablesReady();
  const [signups, logins, done, submitted, tasks, tasksDone, notes, bugs, replies, syncErrors] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: { gte: week } }, select: { id: true, createdAt: true } }),
    prisma.user.findMany({ where: { lastLoginAt: { gte: since } }, select: { id: true, lastLoginAt: true, lastLoginMethod: true } }),
    prisma.assignment.findMany({ where: { completedAt: { gte: since } }, orderBy: { completedAt: "desc" }, take: 80, select: { userId: true, completedAt: true } }),
    prisma.assignment.findMany({ where: { submittedAt: { gte: since } }, orderBy: { submittedAt: "desc" }, take: 80, select: { userId: true, submittedAt: true } }),
    prisma.task.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 60, select: { userId: true, createdAt: true } }),
    prisma.task.findMany({ where: { completedAt: { gte: since } }, orderBy: { completedAt: "desc" }, take: 60, select: { userId: true, completedAt: true } }),
    prisma.note.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 40, select: { userId: true, createdAt: true } }),
    prisma.bugReport.findMany({ where: { createdAt: { gte: week } }, orderBy: { createdAt: "desc" }, take: 20, select: { userId: true, createdAt: true, message: true } }),
    ready ? prisma.adminMessage.findMany({ where: { fromAdmin: false, createdAt: { gte: week } }, orderBy: { createdAt: "desc" }, take: 20, select: { userId: true, createdAt: true, body: true } }) : [],
    prisma.syncLog.findMany({ where: { status: "error", startedAt: { gte: since } }, orderBy: { startedAt: "desc" }, take: 20, select: { userId: true, startedAt: true, errorMessage: true } }),
  ]);
  const ids = new Set<string>([...done, ...submitted, ...tasks, ...tasksDone, ...notes, ...bugs, ...replies, ...syncErrors].map((r) => r.userId));
  for (const u of [...signups, ...logins]) ids.add(u.id);
  const users = await prisma.user.findMany({ where: { id: { in: [...ids] } }, select: { id: true, name: true } });
  const name = new Map(users.map((u) => [u.id, u.name]));
  const item = (userId: string, at: Date | null, kind: FeedKind, text: string): FeedItem => ({ userId, name: name.get(userId) ?? "Someone", at: (at ?? new Date(0)).toISOString(), kind, text });
  const out: FeedItem[] = [
    ...signups.map((u) => item(u.id, u.createdAt, "signup", "signed up")),
    ...logins.map((u) => item(u.id, u.lastLoginAt, "login", u.lastLoginMethod ? `logged in with ${u.lastLoginMethod}` : "logged in")),
    ...done.map((a) => item(a.userId, a.completedAt, "done", "finished an assignment")),
    ...submitted.map((a) => item(a.userId, a.submittedAt, "submitted", "turned in an assignment")),
    ...tasks.map((t) => item(t.userId, t.createdAt, "task", "added a task")),
    ...tasksDone.map((t) => item(t.userId, t.completedAt, "task-done", "checked off a task")),
    ...notes.map((n) => item(n.userId, n.createdAt, "note", "wrote a note")),
    ...bugs.map((b) => item(b.userId, b.createdAt, "bug", `sent feedback: ${b.message.slice(0, 120)}`)),
    ...replies.map((m) => item(m.userId, m.createdAt, "reply", `replied to you: ${m.body.slice(0, 120)}`)),
    ...syncErrors.map((s) => item(s.userId, s.startedAt, "sync-error", `Canvas sync failed${s.errorMessage ? `: ${s.errorMessage.slice(0, 100)}` : ""}`)),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
}

/** One student's day in numbers: here or not, time spent, how much got done. */
async function today(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, timezone: true, lastActiveAt: true, createdAt: true, totalActiveMinutes: true } });
  if (!u) return null;
  const start = DateTime.now().setZone(u.timezone || "America/New_York").startOf("day").toJSDate();
  const now = new Date();
  const ready = await adminTablesReady();
  const [tabs, day, ai, done, submitted, tasksDone, tasksAdded] = await Promise.all([
    prisma.tabPresence.findMany({ where: { userId, lastSeenAt: { gte: new Date(Date.now() - ONLINE_MS) } }, select: { idle: true, device: true } }),
    prisma.userActivityDay.findUnique({ where: { userId_day: { userId, day: now.toISOString().slice(0, 10) } } }),
    ready ? prisma.aiUsage.findUnique({ where: { userId_day: { userId, day: now.toISOString().slice(0, 10) } } }).catch(() => null) : null,
    prisma.assignment.count({ where: { userId, completedAt: { gte: start } } }),
    prisma.assignment.count({ where: { userId, submittedAt: { gte: start } } }),
    prisma.task.count({ where: { userId, completedAt: { gte: start } } }),
    prisma.task.count({ where: { userId, createdAt: { gte: start } } }),
  ]);
  return {
    user: { id: u.id, name: u.name, email: u.email, lastActiveAt: u.lastActiveAt, createdAt: u.createdAt, totalActiveMinutes: u.totalActiveMinutes },
    online: tabs.length > 0,
    active: tabs.some((t) => !t.idle),
    mobile: tabs.some((t) => t.device === "mobile"),
    tabs: tabs.length,
    today: { minutes: day?.activeMinutes ?? 0, opens: day?.opens ?? 0, ai: ai?.requests ?? 0, done, submitted, tasksDone, tasksAdded },
  };
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const u = request.nextUrl.searchParams.get("u");
    if (u) {
      const s = await today(u);
      return s ? NextResponse.json(s) : NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const hours = Math.min(168, Math.max(1, Number(request.nextUrl.searchParams.get("hours") ?? 24) || 24));
    const [people, items] = await Promise.all([floor(), feed(hours)]);
    return NextResponse.json({ people, feed: items, at: new Date().toISOString() });
  } catch (err) {
    return handleApiError(err);
  }
}
