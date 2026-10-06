import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { initiateSubmissionFileUpload, confirmFileUpload } from "@/lib/canvas/client";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), name: z.string().min(1).max(255), size: z.number().int().nonnegative(), contentType: z.string().max(255) }),
  z.object({ action: z.literal("confirm"), location: z.string().min(1).max(2048) }),
]);

/**
 * Lets the browser upload submission files straight to Canvas's storage,
 * so file size isn't capped by Vercel's 4.5 MB request limit. "start" asks
 * Canvas for an upload target (the token stays on the server); after the
 * browser sends the bytes there, "confirm" finishes the upload and returns
 * the Canvas file id to submit with.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]/upload">) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;
    const body = bodySchema.parse(await request.json());

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);
    const token = await getFreshCanvasToken(connection);

    if (body.action === "start") {
      const allowed = JSON.parse(assignment.submissionTypes) as string[];
      if (!allowed.includes("online_upload")) return jsonError("This assignment doesn't take file uploads", 422);
      const target = await initiateSubmissionFileUpload(connection.baseUrl, token, Number(assignment.course.canvasId), Number(assignment.canvasId), {
        name: body.name,
        size: body.size,
        contentType: body.contentType || "application/octet-stream",
      });
      return NextResponse.json({ uploadUrl: target.upload_url, uploadParams: target.upload_params });
    }

    const fileId = await confirmFileUpload(connection.baseUrl, token, body.location);
    return NextResponse.json({ fileId });
  } catch (err) {
    return handleApiError(err);
  }
}
