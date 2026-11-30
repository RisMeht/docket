import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const DAY_MS = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS);

// The whole payload, kept for a minute: the admin chrome, Home, People and
// Insights all read it, often from a laptop and a phone at once, and each
// build scans 120 days of activity rows.
let memo: { at: number; body: unknown } | null = null;

export async function GET() {
  try {
    await requireAdmin();
    if (memo && Date.now() - memo.at < 60_000) return NextResponse.json(memo.body);
    const since = dayKey(daysAgo(120));
    const liveCutoff = new Date(Date.now() - 11 * 60_000);
    await prisma.tabPresence.deleteMany({ where: { lastSeenAt: { lt: daysAgo(1) } } });
    const [users, days, completions, tabs] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          isActive: true,
          lastLoginAt: true,
          lastLoginMethod: true,
          loginCount: true,
          lastActiveAt: true,
          totalOpens: true,
          totalActiveMinutes: true,
          canvasConnection: { select: { lastSyncedAt: true, connectionSource: true, lastSyncStatus: true } },
          _count: { select: { assignments: true, tasks: true, notes: true } },
        },
      }),
      prisma.userActivityDay.findMany({ where: { day: { gte: since } }, select: { userId: true, day: true, opens: true, activeMinutes: true } }),
      prisma.assignment.groupBy({ by: ["userId"], where: { completedAt: { not: null } }, _count: { _all: true } }),
      prisma.tabPresence.findMany({
        where: { lastSeenAt: { gte: liveCutoff } },
        select: { tabId: true, userId: true, path: true, idle: true, device: true, startedAt: true, lastSeenAt: true, user: { select: { name: true, email: true } } },
        orderBy: { startedAt: "asc" },
      }),
    ]);
    const liveUsers = new Set(tabs.filter((t) => !t.idle).map((t) => t.userId));

    const completedBy = new Map(completions.map((c) => [c.userId, c._count._all]));
    const daysByUser = new Map<string, Map<string, number>>();
    for (const d of days) {
      if (!daysByUser.has(d.userId)) daysByUser.set(d.userId, new Map());
      daysByUser.get(d.userId)!.set(d.day, d.opens);
    }

    const today = dayKey(new Date());
    const within = (n: number) => dayKey(daysAgo(n - 1));
    const activeSet = (n: number) => new Set(days.filter((d) => d.day >= within(n)).map((d) => d.userId));
    const dau = activeSet(1).size;
    const wau = activeSet(7).size;
    const mau = activeSet(30).size;

    // Last 30 days: active users, opens, signups per day.
    const daily = Array.from({ length: 30 }, (_, i) => {
      const key = dayKey(daysAgo(29 - i));
      const rows = days.filter((d) => d.day === key);
      return {
        day: key,
        activeUsers: rows.length,
        opens: rows.reduce((a, r) => a + r.opens, 0),
        minutes: rows.reduce((a, r) => a + r.activeMinutes, 0),
        signups: users.filter((u) => dayKey(u.createdAt) === key).length,
      };
    });

    // Weekly signup cohorts (last 8 weeks): % of the cohort active in each
    // following week. Week 0 is the signup week itself.
    const cohorts = Array.from({ length: 8 }, (_, i) => {
      const start = daysAgo((7 - i) * 7 + 7);
      const end = daysAgo((7 - i) * 7);
      const members = users.filter((u) => u.createdAt >= start && u.createdAt < end);
      const weeks = Array.from({ length: 8 - i }, (_, w) => {
        const ws = dayKey(new Date(start.getTime() + w * 7 * DAY_MS));
        const we = dayKey(new Date(start.getTime() + (w + 1) * 7 * DAY_MS));
        if (members.length === 0) return null;
        const active = members.filter((m) => [...(daysByUser.get(m.id)?.keys() ?? [])].some((d) => d >= ws && d < we)).length;
        return Math.round((active / members.length) * 100);
      });
      return { weekOf: dayKey(start), size: members.length, weeks };
    });

    // Classic Dn retention over users old enough to measure it.
    function retention(n: number) {
      const eligible = users.filter((u) => u.createdAt <= daysAgo(n));
      if (eligible.length === 0) return null;
      const kept = eligible.filter((u) => {
        const target = dayKey(new Date(u.createdAt.getTime() + n * DAY_MS));
        return [...(daysByUser.get(u.id)?.keys() ?? [])].some((d) => d >= target);
      }).length;
      return Math.round((kept / eligible.length) * 100);
    }

    const rows = users
      .map((u) => {
        const ud = daysByUser.get(u.id) ?? new Map<string, number>();
        const opens7 = [...ud.entries()].filter(([d]) => d >= within(7)).reduce((a, [, o]) => a + o, 0);
        const minutes7 = days.filter((d) => d.userId === u.id && d.day >= within(7)).reduce((a, d) => a + d.activeMinutes, 0);
        const userTabs = tabs.filter((t) => t.userId === u.id);
        const activeDays30 = [...ud.keys()].filter((d) => d >= within(30)).length;
        let streak = 0;
        for (let i = 0; ; i++) {
          const k = dayKey(daysAgo(i));
          if (ud.has(k)) streak++;
          else if (i === 0) continue;
          else break;
          if (i > 365) break;
        }
        // Falls back to the last Canvas sync for activity that predates
        // open tracking — syncs only run while the app is open.
        const lastSeen = u.lastActiveAt ?? null;
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          createdAt: u.createdAt,
          isActive: u.isActive,
          lastLoginAt: u.lastLoginAt,
          lastLoginMethod: u.lastLoginMethod,
          loginCount: u.loginCount,
          lastSeen,
          lastSync: u.canvasConnection?.lastSyncedAt ?? null,
          online: userTabs.some((t) => !t.idle) ? "active" : userTabs.length ? "idle" : null,
          openTabs: userTabs.length,
          minutes7,
          totalMinutes: u.totalActiveMinutes,
          totalOpens: u.totalOpens,
          opens7,
          activeDays30,
          streak,
          canvas: u.canvasConnection ? u.canvasConnection.connectionSource : null,
          canvasBroken: u.canvasConnection?.lastSyncStatus === "error",
          assignments: u._count.assignments,
          completed: completedBy.get(u.id) ?? 0,
          tasks: u._count.tasks,
          notes: u._count.notes,
          activeToday: ud.has(today),
        };
      })
      .sort((a, b) => (b.lastSeen ? new Date(b.lastSeen).getTime() : 0) - (a.lastSeen ? new Date(a.lastSeen).getTime() : 0));

    const total = users.length;
    const minutes7 = days.filter((d) => d.day >= within(7)).reduce((a, d) => a + d.activeMinutes, 0);
    const body = {
      live: {
        people: liveUsers.size,
        idlePeople: new Set(tabs.map((t) => t.userId)).size - liveUsers.size,
        tabs: tabs.length,
        activeTabs: tabs.filter((t) => !t.idle).length,
        list: tabs.map((t) => ({
          tabId: t.tabId,
          name: t.user.name,
          email: t.user.email,
          idle: t.idle,
          device: t.device,
          since: t.startedAt,
          lastSeenAt: t.lastSeenAt,
        })),
      },
      kpis: {
        minutes7,
        avgMinutesPerActiveUser7: wau ? Math.round(minutes7 / wau) : 0,
        totalUsers: total,
        newUsers7: users.filter((u) => u.createdAt >= daysAgo(7)).length,
        newUsers30: users.filter((u) => u.createdAt >= daysAgo(30)).length,
        dau,
        wau,
        mau,
        stickiness: mau ? Math.round((dau / mau) * 100) : 0,
        canvasConnectedPct: total ? Math.round((users.filter((u) => u.canvasConnection).length / total) * 100) : 0,
        extensionUsers: users.filter((u) => u.canvasConnection?.connectionSource === "extension").length,
        opens7: days.filter((d) => d.day >= within(7)).reduce((a, d) => a + d.opens, 0),
        avgOpensPerActiveUser7: wau ? +(days.filter((d) => d.day >= within(7)).reduce((a, d) => a + d.opens, 0) / wau).toFixed(1) : 0,
        d1: retention(1),
        d7: retention(7),
        d30: retention(30),
        neverReturned: users.filter((u) => (daysByUser.get(u.id)?.size ?? 0) <= 1 && u.createdAt <= daysAgo(2)).length,
      },
      daily,
      cohorts,
      users: rows,
    };
    memo = { at: Date.now(), body };
    return NextResponse.json(body);
  } catch (err) {
    return handleApiError(err);
  }
}
