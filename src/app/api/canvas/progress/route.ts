import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";

/*
 * What the first sync has brought in so far, polled every second or so by
 * the Building step (onboarding, Settings) while Canvas connects. Classes
 * are written before their assignments, so the counts grow in that order.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const [connection, classes, assignments] = await Promise.all([
      prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { lastSyncStatus: true, lastSyncError: true, lastSyncedAt: true, connectionSource: true } }),
      prisma.course.count({ where: { userId: user.id, isActive: true, archived: false } }),
      prisma.assignment.count({ where: { userId: user.id, deletedAt: null } }),
    ]);
    return NextResponse.json(
      {
        connected: !!connection,
        state: connection?.lastSyncStatus ?? "none",
        error: connection?.lastSyncError ?? null,
        syncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
        source: connection?.connectionSource ?? null,
        classes,
        assignments,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return handleApiError(err);
  }
}
