import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { openReports } from "@/lib/chat";

/** The few live numbers the admin chrome shows on every view (badges and
 * the online dot). Four indexed counts, so the shell no longer pulls the
 * whole analytics payload just to draw a badge. */
export async function GET() {
  try {
    await requireAdmin();
    const ready = await adminTablesReady();
    const now = new Date();
    const [tabs, openFeedback, replies, scheduled, reports] = await Promise.all([
      prisma.tabPresence.findMany({ where: { lastSeenAt: { gte: new Date(now.getTime() - 11 * 60_000) }, idle: false }, select: { userId: true }, distinct: ["userId"] }),
      prisma.bugReport.count({ where: { resolvedAt: null } }),
      ready ? prisma.adminMessage.findMany({ where: { fromAdmin: false, readAt: null }, select: { userId: true }, distinct: ["userId"] }) : [],
      ready ? prisma.broadcast.count({ where: { active: true, startsAt: { gt: now } } }) : 0,
      openReports(),
    ]);
    return NextResponse.json({ live: tabs.length, openFeedback, unreadReplies: replies.length, scheduled, reports });
  } catch (err) {
    return handleApiError(err);
  }
}
