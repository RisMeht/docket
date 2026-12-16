import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncCanvasAssignmentsLight } from "@/lib/canvas/sync";
import { syncAllGoogleTasks } from "@/lib/google-tasks";

export const maxDuration = 300;

/**
 * Triggered by Vercel Cron (see vercel.json), once a day. A light sync
 * (assignments, grades) for students who used Docket in the last two weeks
 * and haven't synced in 6 hours. It used to full-sync every account ever
 * connected, all at once, which burned server CPU on people who'd left.
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const connections = await prisma.canvasConnection.findMany({
    where: {
      connectionSource: { not: "extension" },
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now - 6 * 3600_000) } }],
      user: { isActive: true, lastActiveAt: { gte: new Date(now - 14 * 86400_000) } },
    },
    select: { userId: true },
  });

  const results: PromiseSettledResult<{ status: string }>[] = [];
  for (let i = 0; i < connections.length; i += 6) {
    results.push(...(await Promise.allSettled(connections.slice(i, i + 6).map((c) => syncCanvasAssignmentsLight(c.userId)))));
  }

  const succeeded = results.filter((r) => r.status === "fulfilled" && r.value.status === "success").length;
  const failed = results.length - succeeded;

  // Google Tasks rides along (read-only import; lib/google-tasks.ts).
  const googleTasks = await syncAllGoogleTasks().catch(() => null);

  return NextResponse.json({ total: results.length, succeeded, failed, googleTasks });
}
