import { prisma } from "@/lib/prisma";
import { hasPush, sendPush } from "@/lib/push";
import { queueCanvasEmails } from "@/lib/canvas-email/server";
import { loadNotifyPrefs } from "@/lib/notify-prefs";
import { fetchCanvasCourseSubmissions } from "@/lib/canvas/client";

/** Teacher comments newer than this get a notification; older ones are
 * history (and keeps the first run after this shipped from flooding). */
const WINDOW_MS = 48 * 3600_000;
const MAX_PER_RUN = 5;

/** Notification rows for comments are tagged with this batchId so each
 * comment notifies once, and the bell can open the assignment. */
export const commentBatchId = (assignmentId: string, commentId: number | string) => `comment:${assignmentId}:${commentId}`;

/**
 * Checks every class for new comments from teachers on the student's
 * assignments and adds each one to the notification bell (plus a push).
 * Best-effort — a failure here never fails the sync.
 */
export async function notifyNewSubmissionComments(
  userId: string,
  baseUrl: string,
  token: string,
  courseIdMap: Map<number, string>,
  canvasUserId: string | null
): Promise<void> {
  if (!(await loadNotifyPrefs(userId)).prefs.comments) return;
  const courseIds = [...courseIdMap.keys()];
  const assignments = await prisma.assignment.findMany({
    where: { userId, deletedAt: null, courseId: { in: [...courseIdMap.values()] } },
    select: { id: true, canvasId: true, courseId: true, name: true },
  });
  const byKey = new Map(assignments.map((a) => [`${a.courseId}:${a.canvasId}`, a]));
  const cutoff = Date.now() - WINDOW_MS;

  const candidates: { batchId: string; commentId: number; assignmentId: string; assignmentName: string; author: string; text: string }[] = [];
  for (let i = 0; i < courseIds.length; i += 6) {
    const results = await Promise.all(
      courseIds.slice(i, i + 6).map(async (cid) => ({ cid, subs: await fetchCanvasCourseSubmissions(baseUrl, token, cid).catch(() => []) }))
    );
    for (const { cid, subs } of results) {
      const courseId = courseIdMap.get(cid);
      for (const sub of subs) {
        const a = byKey.get(`${courseId}:${sub.assignment_id}`);
        if (!a) continue;
        for (const c of sub.submission_comments ?? []) {
          const mine = (canvasUserId && String(c.author_id) === canvasUserId) || (sub.user_id != null && c.author_id === sub.user_id);
          if (mine || Date.parse(c.created_at) < cutoff) continue;
          candidates.push({ batchId: commentBatchId(a.id, c.id), commentId: c.id, assignmentId: a.id, assignmentName: a.name, author: c.author_name, text: c.comment });
        }
      }
    }
  }
  if (!candidates.length) return;

  const already = await prisma.adminNotification.findMany({
    where: { userId, batchId: { in: candidates.map((c) => c.batchId) } },
    select: { batchId: true },
  });
  const done = new Set(already.map((n) => n.batchId));
  const fresh = candidates.filter((c) => !done.has(c.batchId)).slice(0, MAX_PER_RUN);
  if (!fresh.length) return;

  const at = new Date().toISOString();
  await queueCanvasEmails(userId, fresh.map((c) => ({ key: c.batchId, kind: "comment" as const, title: `${c.author} commented on ${c.assignmentName}`, body: `${c.author}: ${c.text.slice(0, 240)}`, course: c.assignmentName, path: `/today?assignment=${c.assignmentId}&comment=${c.commentId}`, at })));
  await prisma.adminNotification.createMany({
    data: fresh.map((c) => ({
      userId,
      batchId: c.batchId,
      title: `${c.author} commented on ${c.assignmentName}`,
      body: c.text.slice(0, 300),
    })),
  });

  if (await hasPush(userId)) {
    for (const c of fresh.slice(0, 3)) {
      await sendPush(userId, {
        title: c.author,
        body: `${c.assignmentName}: ${c.text.slice(0, 140)}`,
        url: `/today?assignment=${c.assignmentId}&comment=${c.commentId}`,
        tag: `comment-${c.batchId}`,
        kind: "comments",
      });
    }
  }
}
