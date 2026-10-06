import { NextResponse } from "next/server";
import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasConversationDetail, fetchCanvasConversations, replyToCanvasConversation } from "@/lib/canvas/client";
import { upsertConversations } from "@/lib/canvas/inbox-sync";

/** Sends a reply to a Canvas Inbox thread, then refreshes that thread. */
export async function POST(request: Request, ctx: RouteContext<"/api/inbox/[id]/reply">) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;
    const body = String((await request.json())?.body ?? "").trim();
    if (!body) return jsonError("Write a message first", 422);
    if (body.length > 10_000) return jsonError("That message is too long", 422);

    const thread = await prisma.canvasConversation.findUnique({ where: { id } });
    if (!thread || thread.userId !== user.id) return jsonError("Not found", 404);
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection?.encryptedToken) return jsonError("Replying needs a Canvas token connection. Reply in Canvas instead.", 409);

    const token = await getFreshCanvasToken(connection);
    await replyToCanvasConversation(connection.baseUrl, token, thread.canvasId, body);

    // Refresh just this thread (not a full list, so nothing else is touched).
    const courses = await prisma.course.findMany({ where: { userId: user.id }, select: { id: true, canvasId: true } });
    const courseIdMap = new Map(courses.map((c) => [Number(c.canvasId), c.id]));
    const list = await fetchCanvasConversations(connection.baseUrl, token).catch(() => null);
    await upsertConversations(
      user.id,
      list?.filter((c) => String(c.id) === thread.canvasId) ?? null,
      courseIdMap,
      (cid) => fetchCanvasConversationDetail(connection.baseUrl, token, cid),
      undefined,
      false
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
