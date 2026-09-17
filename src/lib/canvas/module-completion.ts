import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { markCanvasModuleItemDone } from "@/lib/canvas/client";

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
  const found = await findEligibleModuleItem(userId, courseId, assignmentCanvasId);
  if (!found) return { marked: false };
  if (found.item.completionDone) return { marked: false };

  const [connection, course] = await Promise.all([
    prisma.canvasConnection.findUnique({ where: { userId } }),
    prisma.course.findUnique({ where: { id: courseId } }),
  ]);
  if (!connection || !course) return { marked: false };

  const token = decryptSecret(connection.encryptedToken);
  await markCanvasModuleItemDone(connection.baseUrl, token, Number(course.canvasId), found.moduleCanvasId, found.item.moduleItemId);

  const module_ = await prisma.courseModule.findFirst({
    where: { userId, courseId, canvasId: String(found.moduleCanvasId) },
  });
  if (module_) {
    const items = JSON.parse(module_.itemsJson) as ModuleItem[];
    const updated = items.map((i) => (i.moduleItemId === found.item.moduleItemId ? { ...i, completionDone: true } : i));
    await prisma.courseModule.update({ where: { id: module_.id }, data: { itemsJson: JSON.stringify(updated) } });
  }

  return { marked: true };
}
