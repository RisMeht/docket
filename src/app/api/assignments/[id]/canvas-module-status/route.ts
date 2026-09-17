import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { findEligibleModuleItem, markModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";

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
    const assignment = await prisma.assignment.findUnique({ where: { id } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const found = await findEligibleModuleItem(user.id, assignment.courseId, assignment.canvasId);
    if (!found) return jsonError("This assignment isn't linked to a Canvas module completion requirement", 400);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);

    await markModuleItemDoneOnCanvas(user.id, assignment.courseId, assignment.canvasId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
