import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { listUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/lists/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = listUpdateSchema.parse(await request.json());
    const existing = await prisma.list.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    const list = await prisma.list.update({ where: { id }, data: body });
    return NextResponse.json({ list });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/lists/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const existing = await prisma.list.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    await prisma.list.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
