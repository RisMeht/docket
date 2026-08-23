import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { noteUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = noteUpdateSchema.parse(await request.json());
    const existing = await prisma.note.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    const note = await prisma.note.update({ where: { id }, data: body });
    return NextResponse.json({ note });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const existing = await prisma.note.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    await prisma.note.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
