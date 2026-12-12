import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { connectFunnel } from "@/lib/connect-funnel";
import { adminTablesReady } from "@/lib/admin-tables";

const DAYS = 30;

/** The Canvas-connect funnel for the last 30 days of signups (Admin > Health). */
export async function GET() {
  try {
    await requireAdmin();
    const now = Date.now();
    const since = new Date(now - DAYS * 86_400_000);
    const users = await prisma.user.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, createdAt: true, workspaceEmoji: true, canvasConnection: { select: { createdAt: true } }, _count: { select: { courses: true } } },
    });
    const ids = users.map((u) => u.id);
    const ready = await adminTablesReady();
    const [views, days] = await Promise.all([
      !ready ? [] : prisma.pageView.groupBy({ by: ["userId"], where: { userId: { in: ids }, path: "/today" }, _min: { at: true } }),
      prisma.userActivityDay.findMany({ where: { userId: { in: ids } }, select: { userId: true, day: true } }),
    ]);
    const firstToday = new Map(views.map((v) => [v.userId, v._min.at]));
    const active = new Map<string, string[]>();
    for (const d of days) active.set(d.userId, [...(active.get(d.userId) ?? []), d.day]);
    const report = connectFunnel(users.map((u) => ({
      createdAt: u.createdAt,
      workspaceEmoji: u.workspaceEmoji,
      connectedAt: u.canvasConnection?.createdAt ?? null,
      hasClasses: u._count.courses > 0,
      firstTodayAt: firstToday.get(u.id) ?? null,
      activeDays: active.get(u.id) ?? [],
    })), now, DAYS);
    return NextResponse.json(report);
  } catch (error) {
    return handleApiError(error);
  }
}
