import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { workspaceUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = workspaceUpdateSchema.parse(await request.json());

    const target = await prisma.user.findUnique({ where: { id } });
    const sameGroup = target && user.workspaceGroupId && target.workspaceGroupId === user.workspaceGroupId;
    if (!target || (id !== user.id && !sameGroup)) return jsonError("Not found", 404);

    const updated = await prisma.user.update({
      where: { id },
      data: { workspaceLabel: body.label, workspaceEmoji: body.emoji },
    });
    return NextResponse.json({ id: updated.id, label: updated.workspaceLabel ?? updated.name, emoji: updated.workspaceEmoji });
  } catch (err) {
    return handleApiError(err);
  }
}
