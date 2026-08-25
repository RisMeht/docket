import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import {
  fetchCanvasAssignments,
  fetchCanvasCourses,
  fetchCanvasDiscussionTopics,
  type CanvasAssignment,
  type CanvasDiscussionTopic,
} from "@/lib/canvas/client";

const COURSE_CONCURRENCY = 4;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export interface SyncResult {
  status: "success" | "error";
  coursesFound: number;
  assignmentsFound: number;
  created: number;
  updated: number;
  errorMessage?: string;
}

export async function syncCanvasForUser(userId: string): Promise<SyncResult> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) {
    return { status: "error", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0, errorMessage: "No Canvas connection" };
  }

  const log = await prisma.syncLog.create({ data: { userId, status: "running" } });
  await prisma.canvasConnection.update({
    where: { userId },
    data: { lastSyncStatus: "running", lastSyncError: null },
  });

  try {
    const token = decryptSecret(connection.encryptedToken);
    const canvasCourses = await fetchCanvasCourses(connection.baseUrl, token);

    let created = 0;
    let updated = 0;
    let assignmentsFound = 0;

    // courseId -> Docket Course.id, needed to scope assignment upserts
    const courseIdMap = new Map<number, string>();

    for (const cc of canvasCourses) {
      const existing = await prisma.course.findUnique({
        where: { userId_canvasId: { userId, canvasId: String(cc.id) } },
      });
      const studentEnrollment = cc.enrollments?.find((e) => e.type === "student") ?? cc.enrollments?.[0] ?? null;
      const gradeFields = {
        currentGrade: studentEnrollment?.computed_current_grade ?? null,
        currentScore: studentEnrollment?.computed_current_score ?? null,
        finalGrade: studentEnrollment?.computed_final_grade ?? null,
        finalScore: studentEnrollment?.computed_final_score ?? null,
      };
      const course = await prisma.course.upsert({
        where: { userId_canvasId: { userId, canvasId: String(cc.id) } },
        create: {
          userId,
          canvasId: String(cc.id),
          name: cc.name,
          courseCode: cc.course_code,
          term: cc.term?.name ?? null,
          isActive: cc.workflow_state !== "completed",
          ...gradeFields,
        },
        update: {
          name: cc.name,
          courseCode: cc.course_code,
          term: cc.term?.name ?? null,
          isActive: cc.workflow_state !== "completed",
          ...gradeFields,
        },
      });
      if (existing) updated++;
      else created++;
      courseIdMap.set(cc.id, course.id);
    }

    const assignmentResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const assignments = await fetchCanvasAssignments(connection.baseUrl, token, cc.id);
      return { courseCanvasId: cc.id, assignments };
    });

    const seenAssignmentCanvasIds = new Set<string>();

    for (const { courseCanvasId, assignments } of assignmentResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId) continue;

      for (const a of assignments) {
        if (a.workflow_state === "deleted") continue;
        assignmentsFound++;
        const canvasId = String(a.id);
        seenAssignmentCanvasIds.add(canvasId);

        const existing = await prisma.assignment.findUnique({
          where: { userId_canvasId: { userId, canvasId } },
        });

        const data = canvasAssignmentToRow(a);

        await prisma.assignment.upsert({
          where: { userId_canvasId: { userId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { courseId, ...data, deletedAt: null },
        });

        if (existing) updated++;
        else created++;
      }
    }

    // Anything previously synced for this user that we didn't see this pass
    // has been removed/hidden on Canvas — soft delete so notes/history stay
    // intact instead of hard-deleting.
    await prisma.assignment.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenAssignmentCanvasIds] },
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });

    // Discussion topics (announcements + regular discussions). A course
    // with discussions disabled/restricted just yields an empty list here
    // rather than failing the whole sync.
    const discussionResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const topics = await fetchCanvasDiscussionTopics(connection.baseUrl, token, cc.id).catch(() => [] as CanvasDiscussionTopic[]);
      return { courseCanvasId: cc.id, topics };
    });

    const seenDiscussionCanvasIds = new Set<string>();

    for (const { courseCanvasId, topics } of discussionResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId) continue;

      for (const t of topics) {
        if (t.workflow_state === "deleted") continue;
        const canvasId = String(t.id);
        seenDiscussionCanvasIds.add(canvasId);

        const data = canvasDiscussionTopicToRow(t);

        await prisma.discussionTopic.upsert({
          where: { userId_canvasId: { userId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { courseId, ...data, deletedAt: null },
        });
      }
    }

    await prisma.discussionTopic.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenDiscussionCanvasIds] },
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });

    await prisma.canvasConnection.update({
      where: { userId },
      data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null },
    });
    await prisma.syncLog.update({
      where: { id: log.id },
      data: {
        finishedAt: new Date(),
        status: "success",
        coursesFound: canvasCourses.length,
        assignmentsFound,
        created,
        updated,
      },
    });

    return { status: "success", coursesFound: canvasCourses.length, assignmentsFound, created, updated };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    await prisma.canvasConnection.update({
      where: { userId },
      data: { lastSyncStatus: "error", lastSyncError: message },
    });
    await prisma.syncLog.update({
      where: { id: log.id },
      data: { finishedAt: new Date(), status: "error", errorMessage: message },
    });
    return { status: "error", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0, errorMessage: message };
  }
}

/** Maps a Canvas assignment (+ embedded submission) to the fields Docket owns from sync. */
export function canvasAssignmentToRow(a: CanvasAssignment) {
  const sub = a.submission;
  return {
    name: a.name,
    description: a.description,
    htmlUrl: a.html_url,
    pointsPossible: a.points_possible,
    submissionTypes: JSON.stringify(a.submission_types ?? []),
    dueAt: a.due_at ? new Date(a.due_at) : null,
    lockAt: a.lock_at ? new Date(a.lock_at) : null,
    unlockAt: a.unlock_at ? new Date(a.unlock_at) : null,
    workflowState: a.workflow_state,
    canvasUpdatedAt: a.updated_at ? new Date(a.updated_at) : null,
    submissionStatus: sub?.workflow_state ?? null,
    submittedAt: sub?.submitted_at ? new Date(sub.submitted_at) : null,
    grade: sub?.grade ?? null,
    score: sub?.score ?? null,
    excused: sub?.excused ?? false,
    missingFlag: sub?.missing ?? false,
    late: sub?.late ?? false,
  };
}

/** Maps a Canvas discussion topic (announcement or regular discussion) to the fields Docket owns from sync. */
export function canvasDiscussionTopicToRow(t: CanvasDiscussionTopic) {
  return {
    title: t.title,
    message: t.message,
    htmlUrl: t.html_url,
    authorName: t.author?.display_name ?? null,
    isAnnouncement: t.is_announcement,
    postedAt: t.posted_at ? new Date(t.posted_at) : null,
    discussionType: t.discussion_type,
    canvasUpdatedAt: t.updated_at ? new Date(t.updated_at) : null,
  };
}
