import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({ resolved: z.boolean() });

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/bug-reports/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const body = patchSchema.parse(await request.json());
    const report = await prisma.bugReport.update({
      where: { id },
      data: { resolvedAt: body.resolved ? new Date() : null },
    });
    return NextResponse.json({ id: report.id, resolvedAt: report.resolvedAt });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/bug-reports/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    await prisma.bugReport.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
