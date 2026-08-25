import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[id]/modules">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const course = await prisma.course.findUnique({ where: { id } });
    if (!course || course.userId !== user.id) return jsonError("Not found", 404);

    const rows = await prisma.courseModule.findMany({
      where: { userId: user.id, courseId: id, deletedAt: null },
      orderBy: [{ position: "asc" }],
    });
    const modules = rows.map((m) => ({
      id: m.id,
      courseId: m.courseId,
      canvasId: m.canvasId,
      name: m.name,
      position: m.position,
      state: m.state,
      items: JSON.parse(m.itemsJson),
    }));
    return NextResponse.json({ modules });
  } catch (err) {
    return handleApiError(err);
  }
}
