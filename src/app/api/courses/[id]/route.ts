import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { courseUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/courses/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = courseUpdateSchema.parse(await request.json());
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    const course = await prisma.course.update({ where: { id }, data: body });
    return NextResponse.json({ course });
  } catch (err) {
    return handleApiError(err);
  }
}
