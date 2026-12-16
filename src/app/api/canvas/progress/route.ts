import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasImportStatus } from "@/lib/canvas/import";

/*
 * What the first sync has brought in so far, polled every second or so by
 * the Building step (onboarding, Settings) while Canvas connects. Classes
 * are written before their assignments, so the counts grow in that order.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const [connection, classes, assignments, imported] = await Promise.all([
      prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { lastSyncStatus: true, lastSyncError: true, lastSyncedAt: true, connectionSource: true, updatedAt: true } }),
      prisma.course.count({ where: { userId: user.id, isActive: true, archived: false } }),
      prisma.assignment.count({ where: { userId: user.id, deletedAt: null } }),
      canvasImportStatus(user.id),
    ]);
    // A sync the time limit cut off never wrote its result: after a few
    // minutes, "running" isn't true any more.
    let state = connection?.lastSyncStatus ?? "none";
    if (state === "running" && imported.state !== "importing" && connection && Date.now() - connection.updatedAt.getTime() > 3 * 60_000) {
      state = connection.lastSyncedAt ? "success" : "error";
    }
    return NextResponse.json(
      {
        connected: !!connection,
        state,
        error: connection?.lastSyncError ?? (state === "error" ? "Canvas stopped answering. Try again." : null),
        syncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
        source: connection?.connectionSource ?? null,
        classes,
        assignments,
        import: imported,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return handleApiError(err);
  }
}
