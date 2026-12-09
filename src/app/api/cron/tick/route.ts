import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { syncCanvasAssignmentsLight } from "@/lib/canvas/sync";
import { classifyAssignment } from "@/lib/status";
import { isPushConfigured, sendPush } from "@/lib/push";
import { syncLeagueMembers } from "@/lib/rewards/league";
import { readState } from "@/lib/rewards/server";
import { settleMonthly, settleReferrals } from "@/lib/referral";
import { flushCanvasEmails } from "@/lib/canvas-email/server";

export const maxDuration = 300;

const ACTIVE = new Set(["due_today", "upcoming"]);
const SYNC_BUDGET_MS = 90_000;

/**
 * Runs every 2 hours in the daytime (GitHub Actions — see .github/workflows/tick.yml,
 * since Vercel's free cron is daily-only). For everyone with push on:
 *  1. quick Canvas sync, which pushes new announcements/messages itself
 *  2. "due in a few hours" nudges
 *  3. reminders the student set on an assignment
 *  4. a 7am day-ahead summary in their own timezone
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  const ok = [process.env.TICK_SECRET, process.env.CRON_SECRET].some((s) => s && auth === `Bearer ${s}`);
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // The league fills itself in (and rolls over on Mondays) whether or not anyone opens Docket or push is set up.
  await syncLeagueMembers({ force: true }).catch(() => 0);
  await settleReferrals().catch(() => 0);
  await settleMonthly().catch(() => null);
  // Canvas emails held by quiet hours or the burst gap, and the daily digests.
  await flushCanvasEmails().catch(() => 0);
  if (!isPushConfigured()) return NextResponse.json({ skipped: "push not configured" });

  const subs = await prisma.pushSubscription.findMany({ select: { userId: true }, distinct: ["userId"] });
  const userIds = subs.map((s) => s.userId);
  // Only students who opened Docket in the last two weeks: syncing people
  // who stopped using it is server CPU spent on nobody.
  const users = await prisma.user.findMany({ where: { id: { in: userIds }, isActive: true, lastActiveAt: { gte: new Date(Date.now() - 14 * 86400_000) } }, select: { id: true, timezone: true, lastMorningPushAt: true } });

  // 1. Sync, 8 at a time, skipping anyone the open app synced recently
  // (it syncs every few minutes while visible). A time budget keeps one
  // slow Canvas from holding the database awake: whoever doesn't fit is
  // picked up next run.
  const started = Date.now();
  const recent = new Set(
    (
      await prisma.canvasConnection.findMany({
        where: { userId: { in: users.map((u) => u.id) }, lastSyncedAt: { gte: new Date(started - 90 * 60_000) } },
        select: { userId: true },
      })
    ).map((c) => c.userId)
  );
  const toSync = users.filter((u) => !recent.has(u.id));
  let synced = 0;
  for (let i = 0; i < toSync.length && Date.now() - started < SYNC_BUDGET_MS; i += 8) {
    const r = await Promise.allSettled(toSync.slice(i, i + 8).map((u) => syncCanvasAssignmentsLight(u.id)));
    synced += r.filter((x) => x.status === "fulfilled" && x.value.status === "success").length;
  }

  const now = new Date();
  let pushed = 0;

  for (const u of users) {
    // Break mode: no "due soon" or morning pings (reminders they set still go).
    const localDay = DateTime.fromJSDate(now).setZone(u.timezone).toISODate()!;
    const onBreak = ((await readState(u.id).catch(() => null))?.prefs.breaks ?? []).some((b) => localDay >= b.start && localDay <= b.end);
    const assignments = await prisma.assignment.findMany({
      where: { userId: u.id, deletedAt: null, hidden: false, course: { isActive: true, archived: false }, dueAt: { gte: new Date(now.getTime() - 86400_000), lte: new Date(now.getTime() + 2 * 86400_000) } },
      include: { course: { select: { name: true, courseCode: true } } },
      orderBy: { dueAt: "asc" },
    });
    const withStatus = assignments.map((a) => ({ a, status: classifyAssignment({ ...a, submissionTypes: JSON.parse(a.submissionTypes) as string[] }, u.timezone, now) }));
    const course = (a: (typeof assignments)[number]) => a.course.courseCode ?? a.course.name;

    // 2. Due within 3 hours.
    const soon = onBreak ? [] : withStatus.filter(({ a, status }) => ACTIVE.has(status) && !a.dueSoonPushedAt && a.dueAt && a.dueAt > now && a.dueAt.getTime() - now.getTime() <= 3 * 3600_000);
    if (soon.length) {
      const first = soon[0].a;
      const at = DateTime.fromJSDate(first.dueAt!).setZone(u.timezone).toFormat("h:mm a");
      pushed += await sendPush(u.id, soon.length === 1
        ? { title: `⏰ Due at ${at}`, body: `${first.name} · ${course(first)}`, url: "/today", tag: `due-${first.id}`, kind: "reminders" }
        : { title: `⏰ ${soon.length} things due soon`, body: soon.map(({ a }) => a.name).slice(0, 3).join(" · "), url: "/today", tag: "due-soon", kind: "reminders" });
      await prisma.assignment.updateMany({ where: { id: { in: soon.map(({ a }) => a.id) } }, data: { dueSoonPushedAt: now } });
    }

    // 3. Student-set reminders.
    const reminders = await prisma.assignment.findMany({
      where: { userId: u.id, deletedAt: null, reminderPushedAt: null, reminderAt: { lte: now, gte: new Date(now.getTime() - 2 * 3600_000) } },
      include: { course: { select: { name: true, courseCode: true } } },
    });
    for (const a of reminders) {
      pushed += await sendPush(u.id, { title: "🔔 Reminder", body: `${a.name} · ${course(a)}`, url: "/today", tag: `rem-${a.id}`, kind: "reminders" });
    }
    if (reminders.length) await prisma.assignment.updateMany({ where: { id: { in: reminders.map((a) => a.id) } }, data: { reminderPushedAt: now } });

    // 3b. Reminders on the student's own tasks.
    const taskReminders = await prisma.task.findMany({
      where: { userId: u.id, completed: false, reminderPushedAt: null, reminderAt: { lte: now, gte: new Date(now.getTime() - 2 * 3600_000) } },
      select: { id: true, title: true, dueAt: true },
    });
    for (const t of taskReminders) {
      const due = t.dueAt ? ` · due ${DateTime.fromJSDate(t.dueAt).setZone(u.timezone).toFormat("ccc h:mm a")}` : "";
      pushed += await sendPush(u.id, { title: "🔔 Reminder", body: `${t.title}${due}`, url: `/today?task=${t.id}`, tag: `task-${t.id}`, kind: "reminders" });
    }
    if (taskReminders.length) await prisma.task.updateMany({ where: { id: { in: taskReminders.map((t) => t.id) } }, data: { reminderPushedAt: now } });

    // 4. Morning summary, once a day between 7:00 and 8:00 local.
    const local = DateTime.fromJSDate(now).setZone(u.timezone);
    const sentToday = u.lastMorningPushAt && DateTime.fromJSDate(u.lastMorningPushAt).setZone(u.timezone).hasSame(local, "day");
    if (local.hour === 7 && !sentToday && !onBreak) {
      const endOfDay = local.endOf("day").toJSDate();
      const today = withStatus.filter(({ a, status }) => ACTIVE.has(status) && a.dueAt && a.dueAt <= endOfDay);
      // Same "missing" as the app's Missing page: Canvas-missing or past due and not turned in.
      const past = await prisma.assignment.findMany({ where: { userId: u.id, deletedAt: null, hidden: false, course: { isActive: true, archived: false }, dueAt: { lt: now } } });
      const missing = past.filter((a) => {
        const st = classifyAssignment({ ...a, submissionTypes: JSON.parse(a.submissionTypes) as string[] }, u.timezone, now);
        return st === "missing" || st === "overdue";
      }).length;
      if (today.length || missing) {
        const parts = [today.length ? `${today.length} due today` : null, missing ? `${missing} missing` : null].filter(Boolean).join(" · ");
        pushed += await sendPush(u.id, { title: `☀️ ${parts}`, body: today.length ? today.map(({ a }) => a.name).slice(0, 3).join(" · ") : "Catch up on missing work in Docket", url: "/today", tag: "morning", kind: "reminders" });
      }
      await prisma.user.update({ where: { id: u.id }, data: { lastMorningPushAt: now } });
    }
  }

  return NextResponse.json({ users: users.length, synced, pushed });
}
