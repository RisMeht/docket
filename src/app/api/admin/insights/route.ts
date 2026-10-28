import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

/**
 * The Health page: funnel, Canvas sync health, coursework, AI trend and
 * reach. Counts and groupBy only, never row text, so it stays cheap on
 * Neon's transfer budget (see HANDOFF cost guardrails).
 */
export async function GET() {
  try {
    await requireAdmin();
    const ready = await adminTablesReady();
    const now = Date.now();
    const day = (n: number) => new Date(now - n * 86_400_000);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const [
      users, newWeek, newMonth, connected, sources, syncStates, expiringSoon, expired,
      syncRuns, active7, active1, assignments, submitted, graded, missing, markedDone,
      logins, verified, pushDevices, pushUsers, ai, signupDays,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: day(7) } } }),
      prisma.user.count({ where: { createdAt: { gte: day(30) } } }),
      prisma.canvasConnection.count(),
      prisma.canvasConnection.groupBy({ by: ["connectionSource"], _count: { _all: true } }),
      prisma.canvasConnection.groupBy({ by: ["lastSyncStatus"], _count: { _all: true } }),
      prisma.canvasConnection.count({ where: { tokenExpiresAt: { gte: new Date(now), lt: day(-7) } } }),
      prisma.canvasConnection.count({ where: { tokenExpiresAt: { lt: new Date(now) }, encryptedRefreshToken: null } }),
      prisma.syncLog.groupBy({ by: ["status"], where: { startedAt: { gte: day(1) } }, _count: { _all: true } }),
      prisma.userActivityDay.findMany({ where: { day: { gte: iso(day(7)) } }, distinct: ["userId"], select: { userId: true } }),
      prisma.userActivityDay.count({ where: { day: iso(new Date(now)) } }),
      prisma.assignment.count(),
      prisma.assignment.count({ where: { submittedAt: { not: null } } }),
      prisma.assignment.count({ where: { submissionStatus: "graded" } }),
      prisma.assignment.count({ where: { missingFlag: true, submittedAt: null } }),
      prisma.assignment.count({ where: { completedOverride: true } }),
      prisma.user.groupBy({ by: ["lastLoginMethod"], _count: { _all: true } }),
      prisma.user.count({ where: { emailVerified: true } }),
      prisma.pushSubscription.count(),
      prisma.pushSubscription.findMany({ distinct: ["userId"], select: { userId: true } }),
      ready ? prisma.aiUsage.groupBy({ by: ["day"], where: { day: { gte: iso(day(13)) } }, _sum: { requests: true, tokensIn: true, tokensOut: true } }) : [],
      prisma.user.findMany({ where: { createdAt: { gte: day(13) } }, select: { createdAt: true } }),
    ]);

    const last14 = Array.from({ length: 14 }, (_, i) => iso(day(13 - i)));
    const aiByDay = new Map(ai.map((r) => [r.day, r._sum]));
    const signupsByDay = new Map<string, number>();
    for (const u of signupDays) signupsByDay.set(iso(u.createdAt), (signupsByDay.get(iso(u.createdAt)) ?? 0) + 1);
    const count = <K extends string>(rows: { _count: { _all: number } }[], key: K) =>
      Object.fromEntries(rows.map((r) => [String((r as Record<string, unknown>)[key] ?? "unknown"), r._count._all]));

    return NextResponse.json({
      funnel: { users, connected, active7: active7.length, activeToday: active1, newWeek, newMonth },
      canvas: { sources: count(sources, "connectionSource"), states: count(syncStates, "lastSyncStatus"), expiringSoon, expired, runs24h: count(syncRuns, "status") },
      coursework: { assignments, submitted, graded, missing, markedDone },
      reach: { logins: count(logins, "lastLoginMethod"), verified, pushDevices, pushUsers: pushUsers.length },
      days: last14,
      ai: last14.map((d) => ({ requests: aiByDay.get(d)?.requests ?? 0, tokens: (aiByDay.get(d)?.tokensIn ?? 0) + (aiByDay.get(d)?.tokensOut ?? 0) })),
      signups: last14.map((d) => signupsByDay.get(d) ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
