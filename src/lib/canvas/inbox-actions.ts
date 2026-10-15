import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { createCanvasConversation, deleteCanvasConversation, fetchCanvasConversationDetail, fetchCanvasConversations, postCanvasSubmissionComment, replyToCanvasConversation, updateCanvasConversation } from "@/lib/canvas/client";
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
export async function replyToThread(userId: string, threadId: string, rawBody: string, attachmentIds: string[] = []): Promise<{ subject: string }> {
  await assertCanvasWritable(userId);
  const body = rawBody.trim();
  if (!body && !attachmentIds.length) throw new CanvasActionError("Write a message first", 422);
  if (body.length > 10_000) throw new CanvasActionError("That message is too long", 422);
  const thread = await prisma.canvasConversation.findUnique({ where: { id: threadId } });
  if (!thread || thread.userId !== userId) throw new CanvasActionError("Not found", 404);
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) throw new CanvasActionError("Replying needs a Canvas token connection. Reply in Canvas instead.", 409);

  const token = await getFreshCanvasToken(connection);
  await replyToCanvasConversation(connection.baseUrl, token, thread.canvasId, body || "(attachment)", attachmentIds);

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

/** Starts a new Canvas Inbox message to people in one class, then pulls the
 * inbox so it shows up. */
export async function startThread(userId: string, input: { courseId: string; personIds: string[]; subject: string; body: string; attachmentIds?: string[] }): Promise<void> {
  await assertCanvasWritable(userId);
  const body = input.body.trim();
  const subject = input.subject.trim();
  if (!body) throw new CanvasActionError("Write a message first", 422);
  if (!input.personIds.length) throw new CanvasActionError("Pick who it's to", 422);
  if (body.length > 10_000 || subject.length > 255) throw new CanvasActionError("That message is too long", 422);
  const course = await prisma.course.findUnique({ where: { id: input.courseId } });
  if (!course || course.userId !== userId) throw new CanvasActionError("Not found", 404);
  const people = await prisma.coursePerson.findMany({ where: { userId, courseId: course.id, id: { in: input.personIds }, deletedAt: null }, select: { canvasId: true } });
  if (!people.length) throw new CanvasActionError("Pick who it's to", 422);
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) throw new CanvasActionError("Sending needs a Canvas token connection. Use Canvas instead.", 409);
  const token = await getFreshCanvasToken(connection);
  await createCanvasConversation(connection.baseUrl, token, { recipients: people.map((p) => p.canvasId), subject: subject || "(No subject)", body, contextCode: `course_${course.canvasId}`, attachmentIds: input.attachmentIds });

  const courses = await prisma.course.findMany({ where: { userId }, select: { id: true, canvasId: true } });
  const courseIdMap = new Map(courses.map((c) => [Number(c.canvasId), c.id]));
  const list = await fetchCanvasConversations(connection.baseUrl, token).catch(() => null);
  await upsertConversations(userId, list?.slice(0, 3) ?? null, courseIdMap, (cid) => fetchCanvasConversationDetail(connection.baseUrl, token, cid), undefined, false);
}

/** Archive or delete one of the student's Inbox threads (and drop it from
 * Docket's list). Star is Canvas-only state, so it isn't stored here. */
export async function changeThread(userId: string, threadId: string, action: "archive" | "delete" | "star" | "unstar"): Promise<void> {
  await assertCanvasWritable(userId);
  const thread = await prisma.canvasConversation.findUnique({ where: { id: threadId } });
  if (!thread || thread.userId !== userId) throw new CanvasActionError("Not found", 404);
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) throw new CanvasActionError("This needs a Canvas token connection. Use Canvas instead.", 409);
  const token = await getFreshCanvasToken(connection);
  if (action === "delete") {
    await deleteCanvasConversation(connection.baseUrl, token, thread.canvasId);
    await prisma.canvasConversation.update({ where: { id: thread.id }, data: { deletedAt: new Date() } });
  } else if (action === "archive") {
    await updateCanvasConversation(connection.baseUrl, token, thread.canvasId, { workflow_state: "archived" });
    await prisma.canvasConversation.update({ where: { id: thread.id }, data: { deletedAt: new Date(), workflowState: "archived" } });
  } else {
    await updateCanvasConversation(connection.baseUrl, token, thread.canvasId, { starred: action === "star" });
  }
}
