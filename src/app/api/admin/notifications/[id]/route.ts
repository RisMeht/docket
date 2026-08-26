import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/** `id` is either a single notification's id (personal send) or a batchId
 * (broadcast) — either way, delete every row it refers to. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/admin/notifications/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const result = await prisma.adminNotification.deleteMany({
      where: { OR: [{ id }, { batchId: id }] },
    });
    return NextResponse.json({ ok: true, deleted: result.count });
  } catch (err) {
    return handleApiError(err);
  }
}
