import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasGradeModel } from "@/lib/canvas/client";
import type { GradeGroup } from "@/lib/grades";

/** A class's grade categories, weights and scores for the what-if calculator. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const course = await prisma.course.findUnique({ where: { id }, select: { userId: true, canvasId: true } });
    if (!course || course.userId !== user.id) return jsonError("Not found", 404);
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection?.encryptedToken) return jsonError("What-if grades need a Canvas token connection.", 409);
    const token = await getFreshCanvasToken(connection);
    const model = await fetchCanvasGradeModel(connection.baseUrl, token, course.canvasId);
    const groups: GradeGroup[] = model.groups.map((g) => ({
      id: String(g.id),
      name: g.name,
      weight: g.group_weight,
      items: (g.assignments ?? []).map((a) => ({ id: String(a.id), name: a.name, points: a.points_possible, score: a.submission?.score ?? null, excused: !!a.submission?.excused, omit: !!a.omit_from_final_grade })),
    }));
    return NextResponse.json({ weighted: model.weighted, groups }, { headers: { "Cache-Control": "private, max-age=120" } });
  } catch (err) {
    return handleApiError(err);
  }
}
