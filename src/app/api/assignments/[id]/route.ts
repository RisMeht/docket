import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { assignmentUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = assignmentUpdateSchema.parse(await request.json());

    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);

    const data: Record<string, unknown> = { ...body };
    if (body.reminderAt !== undefined) {
      data.reminderAt = body.reminderAt ? new Date(body.reminderAt) : null;
    }
    if (body.completedOverride === true) {
      data.completedAt = new Date();
      // Marking something done clears its flag and star — they exist to
      // surface what still needs attention, not to decorate finished work.
      data.priority = null;
      data.starred = false;
    }
    if (body.completedOverride === false || body.completedOverride === null) data.completedAt = null;

    const updated = await prisma.assignment.update({ where: { id }, data });
    return NextResponse.json({ assignment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
