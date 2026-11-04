import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { deleteCanvasSubmissionComment, fetchCanvasOwnSubmission, postCanvasSubmissionComment } from "@/lib/canvas/client";
import { toSubmissionView } from "@/lib/canvas/submissions";

/** Every attempt the student has turned in on Canvas (newest first), plus
 * the comment thread teachers use for feedback. */
export async function GET(_request: Request, ctx: RouteContext<"/api/assignments/[id]/submissions">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return NextResponse.json({ attempts: [], comments: [], connected: false });

    const token = await getFreshCanvasToken(connection);
    const sub = await fetchCanvasOwnSubmission(connection.baseUrl, token, Number(assignment.course.canvasId), Number(assignment.canvasId));

    const { attempts, comments } = toSubmissionView(sub);

    return NextResponse.json({ attempts, comments, connected: true, canvasUrl: assignment.htmlUrl ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}

const commentSchema = z.object({ text: z.string().trim().min(1).max(5000) });

/** Posts a comment to the teacher on this assignment's Canvas thread. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]/submissions">) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;
    const { text } = commentSchema.parse(await request.json());

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);

    const token = await getFreshCanvasToken(connection);
    await postCanvasSubmissionComment(connection.baseUrl, token, Number(assignment.course.canvasId), Number(assignment.canvasId), text);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Deletes one of the student's own comments (?commentId=). */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]/submissions">) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;
    const commentId = Number(request.nextUrl.searchParams.get("commentId"));
    if (!Number.isInteger(commentId) || commentId <= 0) return jsonError("Pick a comment", 422);

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);

    const token = await getFreshCanvasToken(connection);
    try {
      await deleteCanvasSubmissionComment(connection.baseUrl, token, Number(assignment.course.canvasId), Number(assignment.canvasId), commentId);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401 || status === 403) return jsonError("Canvas won't let you delete this comment. Your teacher may have turned that off.", 403);
      throw err;
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
