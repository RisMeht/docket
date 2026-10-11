import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { CanvasApiError, fetchCanvasDiscussionView, postCanvasDiscussionEntry, type CanvasDiscussionEntry } from "@/lib/canvas/client";
import { assertCanvasWritable } from "@/lib/canvas/read-only";

export type DiscussionEntryDTO = { id: string; author: string; avatar: string | null; message: string; createdAt: string; mine: boolean; replies: DiscussionEntryDTO[] };

async function load(userId: string, id: string) {
  const topic = await prisma.discussionTopic.findUnique({ where: { id }, include: { course: { select: { canvasId: true } } } });
  if (!topic || topic.userId !== userId) return null;
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) return { topic, connection: null, token: null };
  return { topic, connection, token: await getFreshCanvasToken(connection) };
}

/** A discussion's replies, as a tree. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const got = await load(user.id, id);
    if (!got) return jsonError("Not found", 404);
    if (!got.connection || !got.token) return NextResponse.json({ entries: [], canReply: false, mustPostFirst: false, needsToken: true });
    const view = await fetchCanvasDiscussionView(got.connection.baseUrl, got.token, got.topic.course.canvasId, got.topic.canvasId);
    if (!view) return NextResponse.json({ entries: [], canReply: true, mustPostFirst: true });
    const people = new Map(view.participants.map((p) => [p.id, p]));
    const self = got.connection.canvasUserId ? Number(got.connection.canvasUserId) : null;
    const map = (e: CanvasDiscussionEntry): DiscussionEntryDTO | null => {
      if (e.deleted && !e.replies?.length) return null;
      const who = e.user_id ? people.get(e.user_id) : undefined;
      return {
        id: String(e.id),
        author: e.deleted ? "Deleted" : (who?.display_name ?? "Someone"),
        avatar: who?.avatar_image_url ?? null,
        message: e.deleted ? "" : (e.message ?? ""),
        createdAt: e.created_at,
        mine: self !== null && e.user_id === self,
        replies: (e.replies ?? []).map(map).filter((x): x is DiscussionEntryDTO => !!x),
      };
    };
    return NextResponse.json({ entries: view.view.map(map).filter(Boolean), canReply: true, mustPostFirst: false });
  } catch (err) {
    if (err instanceof CanvasApiError) return jsonError("Couldn't load replies from Canvas.", 502);
    return handleApiError(err);
  }
}

const bodySchema = z.object({ message: z.string().trim().min(1).max(20_000), parentId: z.string().regex(/^\d+$/).optional() });

/** Replies to the discussion, or to one entry in it. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    await assertCanvasWritable(user.id);
    const { message, parentId } = bodySchema.parse(await request.json());
    const got = await load(user.id, id);
    if (!got) return jsonError("Not found", 404);
    if (!got.connection || !got.token) return jsonError("Replying needs a Canvas token connection. Reply in Canvas instead.", 409);
    const html = message
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
      .join("");
    await postCanvasDiscussionEntry(got.connection.baseUrl, got.token, got.topic.course.canvasId, got.topic.canvasId, html, parentId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof CanvasApiError) return jsonError(err.status === 403 ? "This discussion doesn't take replies right now." : "Canvas didn't accept that reply. Try again.", 502);
    return handleApiError(err);
  }
}
