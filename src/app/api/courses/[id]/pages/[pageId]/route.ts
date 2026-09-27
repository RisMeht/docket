import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasPageDetail } from "@/lib/canvas/client";

export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[id]/pages/[pageId]">) {
  try {
    const user = await requireUser();
    const { id, pageId } = await ctx.params;
    const page = await prisma.coursePage.findUnique({ where: { id: pageId } });
    if (!page || page.userId !== user.id || page.courseId !== id) return jsonError("Not found", 404);

    if (page.body != null) return NextResponse.json({ page });

    const [course, connection] = await Promise.all([
      prisma.course.findUnique({ where: { id } }),
      prisma.canvasConnection.findUnique({ where: { userId: user.id } }),
    ]);
    if (!course || !connection) return jsonError("Canvas not connected", 400);

    const token = await getFreshCanvasToken(connection);
    const detail = await fetchCanvasPageDetail(connection.baseUrl, token, Number(course.canvasId), page.canvasId);

    const updated = await prisma.coursePage.update({
      where: { id: pageId },
      data: { body: detail.body ?? "" },
    });
    return NextResponse.json({ page: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
