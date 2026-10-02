import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasOwnSubmission, postCanvasSubmissionComment, type CanvasSubmissionVersion } from "@/lib/canvas/client";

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

    const history: CanvasSubmissionVersion[] = sub.submission_history?.length ? sub.submission_history : [sub];
    const attempts = history
      .filter((v) => v.submitted_at && v.submission_type)
      .map((v) => ({
        attempt: v.attempt,
        submittedAt: v.submitted_at,
        type: v.submission_type,
        late: Boolean(v.late),
        body: v.body ?? null,
        url: v.url ?? null,
        files: (v.attachments ?? []).map((f) => ({
          id: f.id,
          name: f.display_name,
          url: f.url,
          previewUrl: f.preview_url ?? null,
          thumbnailUrl: f.thumbnail_url ?? null,
          size: f.size ?? null,
          contentType: f["content-type"] ?? null,
        })),
      }))
      .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));

    const comments = (sub.submission_comments ?? []).map((c) => ({
      id: c.id,
      author: c.author_name,
      mine: sub.user_id != null && c.author_id === sub.user_id,
      body: c.comment,
      createdAt: c.created_at,
    }));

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
