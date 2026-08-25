import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[id]/pages">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const course = await prisma.course.findUnique({ where: { id } });
    if (!course || course.userId !== user.id) return jsonError("Not found", 404);

    const pages = await prisma.coursePage.findMany({
      where: { userId: user.id, courseId: id, deletedAt: null },
      orderBy: [{ canvasUpdatedAt: "desc" }],
    });
    return NextResponse.json({ pages });
  } catch (err) {
    return handleApiError(err);
  }
}
