import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasConversationDetail, fetchCanvasConversations, postCanvasSubmissionComment, replyToCanvasConversation } from "@/lib/canvas/client";
import { upsertConversations } from "@/lib/canvas/inbox-sync";
import { assertCanvasWritable } from "@/lib/canvas/read-only";

/** A problem the student should hear about in plain words. */
export class CanvasActionError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Sends a reply to a Canvas Inbox thread, then refreshes just that thread.
 * Shared by the Inbox reply box and the assistant. */
export async function replyToThread(userId: string, threadId: string, rawBody: string): Promise<{ subject: string }> {
  await assertCanvasWritable(userId);
  const body = rawBody.trim();
  if (!body) throw new CanvasActionError("Write a message first", 422);
  if (body.length > 10_000) throw new CanvasActionError("That message is too long", 422);
  const thread = await prisma.canvasConversation.findUnique({ where: { id: threadId } });
  if (!thread || thread.userId !== userId) throw new CanvasActionError("Not found", 404);
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) throw new CanvasActionError("Replying needs a Canvas token connection. Reply in Canvas instead.", 409);

  const token = await getFreshCanvasToken(connection);
  await replyToCanvasConversation(connection.baseUrl, token, thread.canvasId, body);

  const courses = await prisma.course.findMany({ where: { userId }, select: { id: true, canvasId: true } });
  const courseIdMap = new Map(courses.map((c) => [Number(c.canvasId), c.id]));
  const list = await fetchCanvasConversations(connection.baseUrl, token).catch(() => null);
  await upsertConversations(
    userId,
    list?.filter((c) => String(c.id) === thread.canvasId) ?? null,
    courseIdMap,
    (cid) => fetchCanvasConversationDetail(connection.baseUrl, token, cid),
    undefined,
    false
  );
  return { subject: thread.subject };
}

/** Posts a comment to the teacher on an assignment's Canvas thread. */
export async function commentOnAssignment(userId: string, assignmentId: string, rawText: string): Promise<{ name: string }> {
  await assertCanvasWritable(userId);
  const text = rawText.trim();
  if (!text) throw new CanvasActionError("Write a comment first", 422);
  if (text.length > 5000) throw new CanvasActionError("That comment is too long", 422);
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId }, include: { course: true } });
  if (!assignment || assignment.userId !== userId) throw new CanvasActionError("Not found", 404);
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) throw new CanvasActionError("No Canvas connection", 400);
  const token = await getFreshCanvasToken(connection);
  await postCanvasSubmissionComment(connection.baseUrl, token, Number(assignment.course.canvasId), Number(assignment.canvasId), text);
  return { name: assignment.name };
}
