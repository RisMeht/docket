import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { taskUpdateSchema } from "@/lib/validations";

async function loadOwned(id: string, userId: string) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task || task.userId !== userId) return null;
  return task;
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = taskUpdateSchema.parse(await request.json());
    const existing = await loadOwned(id, user.id);
    if (!existing) return jsonError("Not found", 404);

    const data: Record<string, unknown> = { ...body };
    if (body.dueAt !== undefined) data.dueAt = body.dueAt ? new Date(body.dueAt) : null;
    if (body.completed === true) {
      data.completedAt = new Date();
      // Marking something done clears its flag and star — they exist to
      // surface what still needs attention, not to decorate finished work.
      data.priority = null;
      data.starred = false;
    }
    if (body.completed === false) data.completedAt = null;

    const task = await prisma.task.update({ where: { id }, data });
    return NextResponse.json({ task });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const existing = await loadOwned(id, user.id);
    if (!existing) return jsonError("Not found", 404);
    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
