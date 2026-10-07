import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

/** The "needs attention" list, top pages and tags for the Overview. */
export async function GET() {
  try {
    await requireAdmin();
    const ready = await adminTablesReady();
    const week = new Date(Date.now() - 7 * 86400_000);
    const [syncErrors, expiring, openBugs, unreadReplies, views, notes, aiWeek] = await Promise.all([
      prisma.canvasConnection.findMany({ where: { lastSyncStatus: "error" }, select: { userId: true, lastSyncError: true, lastSyncedAt: true, user: { select: { name: true } } }, take: 20 }),
      prisma.canvasConnection.findMany({ where: { tokenExpiresAt: { lt: new Date(Date.now() + 7 * 86400_000) } }, select: { userId: true, tokenExpiresAt: true, user: { select: { name: true } } }, take: 20 }),
      prisma.bugReport.count({ where: { resolvedAt: null } }),
      ready ? prisma.adminMessage.findMany({ where: { fromAdmin: false, readAt: null }, select: { userId: true }, distinct: ["userId"] }) : [],
      ready ? prisma.pageView.findMany({ where: { at: { gte: week } }, select: { path: true } }) : [],
      ready ? prisma.adminUserNote.findMany({ select: { userId: true, tags: true } }) : [],
      ready ? prisma.aiUsage.findMany({ where: { day: { gte: week.toISOString().slice(0, 10) } }, select: { requests: true, tokensIn: true, tokensOut: true } }) : [],
    ]);
    const bucket = (p: string) => p.replace(/\/[a-z0-9]{20,}/gi, "/:id").split("?")[0] || "/";
    const counts = new Map<string, number>();
    for (const v of views) counts.set(bucket(v.path), (counts.get(bucket(v.path)) ?? 0) + 1);
    const tags: Record<string, string[]> = {};
    for (const n of notes) {
      try {
        tags[n.userId] = JSON.parse(n.tags);
      } catch {}
    }
    return NextResponse.json({
      attention: {
        syncErrors: syncErrors.map((s) => ({ userId: s.userId, name: s.user.name, error: s.lastSyncError, at: s.lastSyncedAt })),
        expiring: expiring.map((e) => ({ userId: e.userId, name: e.user.name, at: e.tokenExpiresAt })),
        openBugs,
        unreadReplies: unreadReplies.length,
      },
      topPages: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([path, n]) => ({ path, n })),
      tags,
      ai7: aiWeek.reduce((s, a) => ({ requests: s.requests + a.requests, tokens: s.tokens + a.tokensIn + a.tokensOut }), { requests: 0, tokens: 0 }),
      tablesReady: ready,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
