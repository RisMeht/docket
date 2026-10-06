import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { isCanvasReadOnly } from "@/lib/canvas/read-only";
import { setPlannerItemComplete } from "@/lib/canvas/client";

/**
 * Mirrors Docket's completion toggle onto the assignment's entry in the
 * student's own Canvas planner/to-do list — the general "mark done" toggle
 * third-party Canvas companion apps use, available for any assignment
 * regardless of module setup. Best-effort: throws on a real failure (no
 * connection, Canvas API error) — callers that want this non-blocking
 * (e.g. mirroring a local completion change) should catch and ignore.
 */
export async function syncAssignmentPlannerComplete(
  userId: string,
  assignmentCanvasId: string,
  markedComplete: boolean
): Promise<void> {
  if (await isCanvasReadOnly(userId)) return;
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) return;

  const token = await getFreshCanvasToken(connection);
  await setPlannerItemComplete(connection.baseUrl, token, "assignment", Number(assignmentCanvasId), markedComplete);
}
