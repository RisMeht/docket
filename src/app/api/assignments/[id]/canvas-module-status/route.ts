import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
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
async function findEligibleModuleItem(userId: string, courseId: string, assignmentCanvasId: string) {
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

export async function GET(_request: Request, ctx: RouteContext<"/api/assignments/[id]/canvas-module-status">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const assignment = await prisma.assignment.findUnique({ where: { id } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const found = await findEligibleModuleItem(user.id, assignment.courseId, assignment.canvasId);
    if (!found) return NextResponse.json({ eligible: false });

    return NextResponse.json({ eligible: true, alreadyDoneOnCanvas: Boolean(found.item.completionDone) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(_request: Request, ctx: RouteContext<"/api/assignments/[id]/canvas-module-status">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const found = await findEligibleModuleItem(user.id, assignment.courseId, assignment.canvasId);
    if (!found) return jsonError("This assignment isn't linked to a Canvas module completion requirement", 400);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);

    const token = decryptSecret(connection.encryptedToken);
    await markCanvasModuleItemDone(
      connection.baseUrl,
      token,
      Number(assignment.course.canvasId),
      found.moduleCanvasId,
      found.item.moduleItemId
    );

    // Reflect the new state locally without waiting on the next full sync.
    const module_ = await prisma.courseModule.findFirst({
      where: { userId: user.id, courseId: assignment.courseId, canvasId: String(found.moduleCanvasId) },
    });
    if (module_) {
      const items = JSON.parse(module_.itemsJson) as ModuleItem[];
      const updated = items.map((i) => (i.moduleItemId === found.item.moduleItemId ? { ...i, completionDone: true } : i));
      await prisma.courseModule.update({ where: { id: module_.id }, data: { itemsJson: JSON.stringify(updated) } });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
