import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasRubricFeedback } from "@/lib/canvas/client";

/** The assignment's rubric and how you were scored on it, live from Canvas. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const a = await prisma.assignment.findUnique({ where: { id }, select: { userId: true, canvasId: true, course: { select: { canvasId: true } } } });
    if (!a || a.userId !== user.id) return jsonError("Not found", 404);
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection?.encryptedToken) return NextResponse.json({ criteria: [] });
    const token = await getFreshCanvasToken(connection);
    const { rubric, assessment } = await fetchCanvasRubricFeedback(connection.baseUrl, token, a.course.canvasId, a.canvasId).catch(() => ({ rubric: [], assessment: null }));
    const criteria = rubric.map((c) => {
      const got = assessment?.[c.id];
      const rating = c.ratings?.find((r) => r.id === got?.rating_id);
      return { id: c.id, title: c.description, detail: c.long_description ?? null, possible: c.points, earned: got?.points ?? null, rating: rating?.description ?? null, comment: got?.comments || null };
    });
    return NextResponse.json({ criteria }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    return handleApiError(err);
  }
}
