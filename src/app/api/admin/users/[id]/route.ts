import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, ADMIN_EMAIL } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { deleteAllScanBackups } from "@/lib/scan-backup-server";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().trim().min(1).max(100).optional(),
  timezone: z.string().min(1).max(100).optional(),
});

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return jsonError("User not found", 404);
    if (target.email.toLowerCase() === ADMIN_EMAIL) return jsonError("Can't modify the admin account", 400);

    const body = patchSchema.parse(await request.json());
    const user = await prisma.user.update({ where: { id }, data: body });
    return NextResponse.json({ id: user.id, isActive: user.isActive, name: user.name, timezone: user.timezone });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return jsonError("User not found", 404);
    if (target.email.toLowerCase() === ADMIN_EMAIL) return jsonError("Can't delete the admin account", 400);

    await deleteAllScanBackups(id);
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
