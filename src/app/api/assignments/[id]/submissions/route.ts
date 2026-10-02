import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasOwnSubmission, type CanvasSubmissionVersion } from "@/lib/canvas/client";

/** Every attempt the student has turned in on Canvas, newest first. */
export async function GET(_request: Request, ctx: RouteContext<"/api/assignments/[id]/submissions">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return NextResponse.json({ attempts: [], comments: [] });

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
      body: c.comment,
      createdAt: c.created_at,
    }));

    return NextResponse.json({ attempts, comments, canvasUrl: assignment.htmlUrl ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}
