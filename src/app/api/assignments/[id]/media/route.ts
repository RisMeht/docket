import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { beginMediaUpload, uploadMediaChunk } from "@/lib/canvas/media-upload";
import { canvasSubmissionWindow } from "@/lib/status";

export const maxDuration = 60;
const startSchema = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive(), contentType: z.string().min(1).max(255) });

/** Small authenticated chunks avoid CORS and the hosting request-size cap.
 * No file or microphone is sent until the student explicitly turns it in. */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;
    const assignment = await prisma.assignment.findUnique({ where: { id }, select: { userId: true, submissionTypes: true, excused: true, lockAt: true, unlockAt: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);
    if (!(JSON.parse(assignment.submissionTypes) as string[]).includes("media_recording")) return jsonError("This assignment doesn't accept recordings", 422);
    if (assignment.excused || canvasSubmissionWindow(assignment) !== "open") return jsonError("This assignment isn't open for submissions", 422);
    if (request.headers.get("content-type")?.includes("application/json")) {
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (!connection) return jsonError("Connect Canvas before turning in a recording", 422);
      const file = startSchema.parse(await request.json());
      const token = await getFreshCanvasToken(connection);
      const ticket = await beginMediaUpload(connection.baseUrl, token, { userId: user.id, assignmentId: id, connectionId: connection.id }, file);
      return NextResponse.json({ ticket }, { headers: { "Cache-Control": "no-store" } });
    }
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!connection) return jsonError("Connect Canvas before turning in a recording", 422);
    const binding = { userId: user.id, assignmentId: id, connectionId: connection.id };
    const form = await request.formData();
    const ticket = form.get("ticket"), chunk = form.get("chunk"), offset = form.get("offset");
    if (typeof ticket !== "string" || ticket.length > 8192 || !(chunk instanceof File) || typeof offset !== "string" || !/^\d+$/.test(offset)) return jsonError("Couldn't read this recording part", 422);
    await uploadMediaChunk(ticket, binding, chunk, Number(offset));
    return NextResponse.json({ received: Number(offset) + chunk.size });
  } catch (error) {
    return handleApiError(error);
  }
}
