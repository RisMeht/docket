import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { isCanvasReadOnly } from "@/lib/canvas/read-only";
import { markCanvasModuleItemDone, unmarkCanvasModuleItemDone } from "@/lib/canvas/client";

interface ModuleItem {
  moduleItemId: number;
  type: string;
  contentId: number | null;
  completionRequirementType: string | null;
  completionDone: boolean | null;
}

/** Finds the module item (if any) that links to this assignment via a
 * "must_mark_done" completion requirement — the only case Canvas exposes a
 * real student-facing completion toggle for. */
export async function findEligibleModuleItem(userId: string, courseId: string, assignmentCanvasId: string) {
  const modules = await prisma.courseModule.findMany({ where: { userId, courseId, deletedAt: null } });
  for (const m of modules) {
    const items = JSON.parse(m.itemsJson) as ModuleItem[];
    const item = items.find(
      (i) =>
        i.type === "Assignment" &&
        String(i.contentId) === assignmentCanvasId &&
        i.completionRequirementType === "must_mark_done"
    );
    if (item) return { moduleCanvasId: Number(m.canvasId), item };
  }
  return null;
}

/** Marks the assignment's linked module item done on Canvas, if one exists,
 * and mirrors the new state into the local module cache. Throws on failure
 * (no connection, Canvas API error) — callers that want this best-effort
 * (e.g. an automatic write-back) should catch and ignore. */
export async function markModuleItemDoneOnCanvas(
  userId: string,
  courseId: string,
  assignmentCanvasId: string
): Promise<{ marked: boolean }> {
  if (await isCanvasReadOnly(userId)) return { marked: false };
  const found = await findEligibleModuleItem(userId, courseId, assignmentCanvasId);
  if (!found) return { marked: false };
  if (found.item.completionDone) return { marked: false };

  const [connection, course] = await Promise.all([
    prisma.canvasConnection.findUnique({ where: { userId } }),
    prisma.course.findUnique({ where: { id: courseId } }),
  ]);
  if (!connection || !course) return { marked: false };

  const token = await getFreshCanvasToken(connection);
  await markCanvasModuleItemDone(connection.baseUrl, token, Number(course.canvasId), found.moduleCanvasId, found.item.moduleItemId);

  await syncModuleItemCache(userId, courseId, found.moduleCanvasId, found.item.moduleItemId, true);

  return { marked: true };
}

/** Reverses markModuleItemDoneOnCanvas — un-marks the linked module item on
 * Canvas when the student un-checks the assignment back to incomplete in
 * Docket. Same best-effort contract: throws on real failure, no-ops if
 * there's nothing eligible to unmark. */
export async function unmarkModuleItemDoneOnCanvas(
  userId: string,
  courseId: string,
  assignmentCanvasId: string
): Promise<{ unmarked: boolean }> {
  if (await isCanvasReadOnly(userId)) return { unmarked: false };
  const found = await findEligibleModuleItem(userId, courseId, assignmentCanvasId);
  if (!found) return { unmarked: false };
  if (!found.item.completionDone) return { unmarked: false };

  const [connection, course] = await Promise.all([
    prisma.canvasConnection.findUnique({ where: { userId } }),
    prisma.course.findUnique({ where: { id: courseId } }),
  ]);
  if (!connection || !course) return { unmarked: false };

  const token = await getFreshCanvasToken(connection);
  await unmarkCanvasModuleItemDone(connection.baseUrl, token, Number(course.canvasId), found.moduleCanvasId, found.item.moduleItemId);

  await syncModuleItemCache(userId, courseId, found.moduleCanvasId, found.item.moduleItemId, false);

  return { unmarked: true };
}

async function syncModuleItemCache(userId: string, courseId: string, moduleCanvasId: number, moduleItemId: number, done: boolean) {
  const module_ = await prisma.courseModule.findFirst({
    where: { userId, courseId, canvasId: String(moduleCanvasId) },
  });
  if (!module_) return;
  const items = JSON.parse(module_.itemsJson) as ModuleItem[];
  const updated = items.map((i) => (i.moduleItemId === moduleItemId ? { ...i, completionDone: done } : i));
  await prisma.courseModule.update({ where: { id: module_.id }, data: { itemsJson: JSON.stringify(updated) } });
}
