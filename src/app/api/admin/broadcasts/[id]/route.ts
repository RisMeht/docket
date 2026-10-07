import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";

/** End a broadcast now (it stays in the list with its stats). */
export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const b = await prisma.broadcast.update({ where: { id }, data: { active: false } });
    await audit("broadcast_end", null, b.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    await prisma.broadcastView.deleteMany({ where: { broadcastId: id } });
    const b = await prisma.broadcast.delete({ where: { id } });
    await audit("broadcast_delete", null, b.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
