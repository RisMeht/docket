import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { adoptCanvasEmail } from "@/lib/canvas/profile-email";
import { upsertConversations, upsertCanvasEvents } from "@/lib/canvas/inbox-sync";
import { notifyNewSubmissionComments } from "@/lib/canvas/comment-notify";
import { classBadgeLabels, courseCodeOverrides } from "@/lib/workspace-appearance";
import { announcementPush, hasPush, sendPush, type PushPayload } from "@/lib/push";
import {
  fetchCanvasAssignments,
  fetchCanvasCourses,
  isCurrentCanvasCourse,
  fetchCanvasProfileEmail,
  fetchCanvasDiscussionTopics,
  fetchCanvasAnnouncements,
  fetchCanvasCourseUsers,
  fetchCanvasCourseFiles,
  fetchCanvasModules,
  fetchCanvasPages,
  canvasEnrollmentRole,
  fetchCanvasConversations,
  fetchCanvasConversationDetail,
  fetchCanvasCalendarEvents,
  type CanvasCourse,
  type CanvasAssignment,
  type CanvasDiscussionTopic,
} from "@/lib/canvas/client";

const COURSE_CONCURRENCY = 8;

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

/** Courses + assignments only — the fast, frequently-changing subset used
 * by both the light (30s) auto-sync and the full sync. Takes the course
 * list and an assignment-fetcher rather than a token, so the exact same
 * upsert logic runs whether the data came from a token-authenticated
 * Canvas API call (the two callers below) or was pushed pre-fetched by
 * the browser extension (see /api/extension/sync), which has no token at
 * all — it reads Canvas using the student's own browser session. */
export async function upsertCoursesAndAssignments(
  userId: string,
  canvasCourses: CanvasCourse[],
  getAssignments: (courseId: number) => Promise<CanvasAssignment[]>
) {
  let created = 0;
  let updated = 0;
  let assignmentsFound = 0;
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const legacyCodes = courseCodeOverrides(account?.workspaceEmoji);
  const badgeLabels = classBadgeLabels(account?.workspaceEmoji);
  let migratedLabels = false;

  // courseId -> Docket Course.id, needed to scope assignment upserts
  const courseIdMap = new Map<number, string>();

    for (const cc of canvasCourses) {
      // Canvas returns a minimal stub — just { id, access_restricted_by_date:
      // true } with no name/course_code/workflow_state at all — for a course
      // the student can technically see in the list but can't actually open
      // (not started yet, view window over, etc). Nothing usable to sync.
      if (!cc.name) continue;

      const existing = await prisma.course.findUnique({
        where: { userId_canvasId: { userId, canvasId: String(cc.id) } },
      });
      if (existing && legacyCodes[existing.id] && badgeLabels[existing.id] === undefined) {
        badgeLabels[existing.id] = legacyCodes[existing.id];
        delete legacyCodes[existing.id];
        migratedLabels = true;
      }
      const current = isCurrentCanvasCourse(cc);
      const studentEnrollment = cc.enrollments?.find((e) => e.type === "student") ?? cc.enrollments?.[0] ?? null;
      const gradeFields = {
        currentGrade: studentEnrollment?.computed_current_grade ?? null,
        currentScore: studentEnrollment?.computed_current_score ?? null,
        finalGrade: studentEnrollment?.computed_final_grade ?? null,
        finalScore: studentEnrollment?.computed_final_score ?? null,
        syllabusBody: cc.syllabus_body ?? null,
      };
      const course = await prisma.course.upsert({
        where: { userId_canvasId: { userId, canvasId: String(cc.id) } },
        create: {
          userId,
          canvasId: String(cc.id),
          name: cc.name,
          courseCode: cc.course_code,
          term: cc.term?.name ?? null,
          isActive: current,
          ...gradeFields,
        },
        update: {
          name: cc.name,
          courseCode: cc.course_code,
          term: cc.term?.name ?? null,
          isActive: current,
          ...gradeFields,
        },
      });
      if (existing) updated++;
      else created++;
      courseIdMap.set(cc.id, course.id);
    }

    if (migratedLabels) {
      let appearance: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(account?.workspaceEmoji ?? "null");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) appearance = parsed as Record<string, unknown>;
      } catch {}
      if (Object.keys(legacyCodes).length) appearance.courseCodeOverrides = legacyCodes;
      else delete appearance.courseCodeOverrides;
      appearance.classBadgeLabels = badgeLabels;
      await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: JSON.stringify(appearance) } });
    }

    // A course whose assignments request fails (403/404/timeout) is left
    // exactly as it was: its assignments are neither updated nor treated
    // as removed. Only courses that actually answered take part in the
    // "no longer on Canvas → soft delete" cleanup below.
    const okCourseCanvasIds = new Set<string>();
    const assignmentResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      try {
        const assignments = await getAssignments(cc.id);
        okCourseCanvasIds.add(String(cc.id));
        return { courseCanvasId: cc.id, assignments };
      } catch {
        return { courseCanvasId: cc.id, assignments: [] as CanvasAssignment[] };
      }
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

    await prisma.assignment.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenAssignmentCanvasIds] },
        deletedAt: null,
        course: { canvasId: { in: [...okCourseCanvasIds] } },
      },
      data: { deletedAt: new Date() },
    });

    return { courseIdMap, created, updated, assignmentsFound };
}

export interface LightSyncResult {
  status: "success" | "error";
  assignmentsFound: number;
  errorMessage?: string;
}

/** Fast path for frequent (~30s) polling — just courses + assignments
 * (which carries grades/submissions), skipping announcements, discussions,
 * people, files, modules, and pages since those change far less often and
 * would multiply the Canvas API calls made every poll. */
/** `comments: false` skips the teacher-comment check (one Canvas call per
 * class) where speed matters most, like the first connect. */
export async function syncCanvasAssignmentsLight(userId: string, { comments = true }: { comments?: boolean } = {}): Promise<LightSyncResult> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) return { status: "error", assignmentsFound: 0, errorMessage: "No Canvas connection" };
  // An extension connection has no token to self-fetch with — its data
  // arrives via the extension pushing to /api/extension/sync instead, on
  // its own schedule, so there's nothing for this polling path to do.
  if (connection.connectionSource === "extension") return { status: "success", assignmentsFound: 0 };

  try {
    const token = await getFreshCanvasToken(connection);
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, notificationEmail: true } });
    if (owner && !owner.notificationEmail && owner.email.endsWith("@docket.local")) {
      await adoptCanvasEmail(userId, await fetchCanvasProfileEmail(connection.baseUrl, token));
    }
    const canvasCourses = await fetchCanvasCourses(connection.baseUrl, token);
    const { assignmentsFound, courseIdMap } = await upsertCoursesAndAssignments(userId, canvasCourses, (courseId) =>
      fetchCanvasAssignments(connection.baseUrl, token, courseId)
    );
    // Announcements are one batched request, so they refresh on every
    // quick sync too instead of waiting for the next full sync.
    const announcements = await fetchCanvasAnnouncements(connection.baseUrl, token, canvasCourses.map((cc) => cc.id)).catch(() => null);
    await upsertDiscussionsAndAnnouncements(userId, courseIdMap, null, announcements);
    // Canvas Inbox (teacher messages) — one request, plus details only for
    // threads that changed.
    await syncInbox(userId, connection.baseUrl, token, courseIdMap);
    if (comments) {
      await notifyNewSubmissionComments(userId, connection.baseUrl, token, courseIdMap, connection.canvasUserId).catch(() => {});
    }
    await prisma.canvasConnection.update({
      where: { userId },
      data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null },
    });
    return { status: "success", assignmentsFound };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncStatus: "error", lastSyncError: message } });
    return { status: "error", assignmentsFound: 0, errorMessage: message };
  }
}

export async function syncCanvasForUser(userId: string): Promise<SyncResult> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) {
    return { status: "error", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0, errorMessage: "No Canvas connection" };
  }
  // See syncCanvasAssignmentsLight — an extension connection has no token
  // to pull with; its data arrives pushed from the extension instead.
  if (connection.connectionSource === "extension") {
    return { status: "success", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0 };
  }

  const log = await prisma.syncLog.create({ data: { userId, status: "running" } });
  await prisma.canvasConnection.update({
    where: { userId },
    data: { lastSyncStatus: "running", lastSyncError: null },
  });

  try {
    const token = await getFreshCanvasToken(connection);
    const canvasCourses = await fetchCanvasCourses(connection.baseUrl, token);
    const { courseIdMap, created, updated, assignmentsFound } = await upsertCoursesAndAssignments(
      userId,
      canvasCourses,
      (courseId) => fetchCanvasAssignments(connection.baseUrl, token, courseId)
    );

    const discussionResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      try {
        return { courseCanvasId: cc.id, topics: await fetchCanvasDiscussionTopics(connection.baseUrl, token, cc.id) };
      } catch {
        return { courseCanvasId: cc.id, topics: null };
      }
    });
    const announcements = await fetchCanvasAnnouncements(
      connection.baseUrl,
      token,
      canvasCourses.map((cc) => cc.id)
    ).catch(() => null);
    await upsertDiscussionsAndAnnouncements(userId, courseIdMap, discussionResults, announcements);
    await syncInbox(userId, connection.baseUrl, token, courseIdMap);
    await notifyNewSubmissionComments(userId, connection.baseUrl, token, courseIdMap, connection.canvasUserId).catch(() => {});
    const self = connection.canvasUserId ? [`user_${connection.canvasUserId}`] : [];
    const events = await fetchCanvasCalendarEvents(connection.baseUrl, token, [...canvasCourses.map((cc) => `course_${cc.id}`), ...self]).catch(() => null);
    await upsertCanvasEvents(userId, events, courseIdMap);

    // Roster (people) per course.
    const peopleResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const people = await fetchCanvasCourseUsers(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, people };
    });

    const seenPersonCanvasIds = new Set<string>();

    for (const { courseCanvasId, people } of peopleResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !people) continue;

      for (const p of people) {
        const canvasId = String(p.id);
        seenPersonCanvasIds.add(`${courseId}:${canvasId}`);
        const data = {
          name: p.name,
          sortableName: p.sortable_name ?? null,
          avatarUrl: p.avatar_url ?? null,
          role: canvasEnrollmentRole(p),
        };
        await prisma.coursePerson.upsert({
          where: { userId_courseId_canvasId: { userId, courseId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { ...data, deletedAt: null },
        });
      }
    }

    for (const { courseCanvasId, people } of peopleResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !people) continue;
      const existingPeople = await prisma.coursePerson.findMany({ where: { userId, courseId, deletedAt: null }, select: { canvasId: true } });
      const staleIds = existingPeople.filter((p) => !seenPersonCanvasIds.has(`${courseId}:${p.canvasId}`)).map((p) => p.canvasId);
      if (staleIds.length > 0) {
        await prisma.coursePerson.updateMany({
          where: { userId, courseId, canvasId: { in: staleIds } },
          data: { deletedAt: new Date() },
        });
      }
    }

    // Files per course.
    const fileResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const files = await fetchCanvasCourseFiles(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, files };
    });

    const seenFileCanvasIds = new Set<string>();

    for (const { courseCanvasId, files } of fileResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !files) continue;

      for (const f of files) {
        const canvasId = String(f.id);
        seenFileCanvasIds.add(canvasId);
        const data = {
          displayName: f.display_name,
          url: f.url,
          contentType: f["content-type"] ?? null,
          size: f.size ?? null,
          canvasUpdatedAt: f.updated_at ? new Date(f.updated_at) : null,
        };
        await prisma.courseFile.upsert({
          where: { userId_canvasId: { userId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { courseId, ...data, deletedAt: null },
        });
      }
    }

    const okFileCourses = fileResults.filter((r) => r.files).map((r) => courseIdMap.get(r.courseCanvasId)).filter((id): id is string => Boolean(id));
    await prisma.courseFile.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenFileCanvasIds] },
        deletedAt: null,
        courseId: { in: okFileCourses },
      },
      data: { deletedAt: new Date() },
    });

    // Modules (with nested items) per course.
    const moduleResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const modules = await fetchCanvasModules(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, modules };
    });

    const seenModuleCanvasIds = new Set<string>();

    for (const { courseCanvasId, modules } of moduleResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !modules) continue;

      for (const m of modules) {
        const canvasId = String(m.id);
        seenModuleCanvasIds.add(canvasId);
        const items = (m.items ?? []).map((i) => ({
          moduleItemId: i.id,
          title: i.title,
          type: i.type,
          htmlUrl: i.html_url ?? null,
          position: i.position,
          published: i.published ?? true,
          contentId: i.content_id ?? null,
          completionRequirementType: i.completion_requirement?.type ?? null,
          completionDone: i.completion_requirement?.completed ?? null,
        }));
        const data = {
          name: m.name,
          position: m.position,
          state: m.state ?? null,
          itemsJson: JSON.stringify(items),
        };
        await prisma.courseModule.upsert({
          where: { userId_canvasId: { userId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { courseId, ...data, deletedAt: null },
        });
      }
    }

    const okModuleCourses = moduleResults.filter((r) => r.modules).map((r) => courseIdMap.get(r.courseCanvasId)).filter((id): id is string => Boolean(id));
    await prisma.courseModule.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenModuleCanvasIds] },
        deletedAt: null,
        courseId: { in: okModuleCourses },
      },
      data: { deletedAt: new Date() },
    });

    // Pages per course — list only (title/url/published); the body is
    // fetched lazily on first open and cached, to avoid an extra Canvas
    // request per page during every sync.
    const pageResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const pages = await fetchCanvasPages(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, pages };
    });

    const seenPageCanvasIds = new Set<string>();

    for (const { courseCanvasId, pages } of pageResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !pages) continue;

      for (const p of pages) {
        const canvasId = p.url;
        seenPageCanvasIds.add(`${courseId}:${canvasId}`);
        const data = {
          title: p.title,
          htmlUrl: p.html_url,
          published: p.published,
          canvasUpdatedAt: p.updated_at ? new Date(p.updated_at) : null,
        };
        await prisma.coursePage.upsert({
          where: { userId_courseId_canvasId: { userId, courseId, canvasId } },
          create: { userId, courseId, canvasId, ...data },
          update: { ...data, deletedAt: null },
        });
      }
    }

    for (const { courseCanvasId, pages } of pageResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !pages) continue;
      const existingPages = await prisma.coursePage.findMany({ where: { userId, courseId, deletedAt: null }, select: { canvasId: true } });
      const stalePageIds = existingPages.filter((p) => !seenPageCanvasIds.has(`${courseId}:${p.canvasId}`)).map((p) => p.canvasId);
      if (stalePageIds.length > 0) {
        await prisma.coursePage.updateMany({
          where: { userId, courseId, canvasId: { in: stalePageIds } },
          data: { deletedAt: new Date() },
        });
      }
    }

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

/** Upserts discussion topics (per course) and announcements (one batched
 * list). `null` means that fetch failed: nothing in that scope is touched
 * or soft-deleted. Shared by the token sync and the extension push. */
export async function upsertDiscussionsAndAnnouncements(
  userId: string,
  courseIdMap: Map<number, string>,
  discussionResults: { courseCanvasId: number; topics: CanvasDiscussionTopic[] | null }[] | null,
  announcements: CanvasDiscussionTopic[] | null
) {
  // Announcements seen for the first time and posted recently get a push.
  const known = new Set(
    (await prisma.discussionTopic.findMany({ where: { userId }, select: { canvasId: true } })).map((t) => t.canvasId)
  );
  const courseNames = new Map(
    (await prisma.course.findMany({ where: { userId }, select: { id: true, name: true, courseCode: true } })).map((c) => [c.id, c.courseCode ?? c.name])
  );
  const fresh: PushPayload[] = [];
  const recentCutoff = Date.now() - 6 * 3600_000;

  async function upsertTopic(courseId: string, t: CanvasDiscussionTopic, isAnnouncement: boolean) {
    if (t.workflow_state === "deleted") return null;
    const canvasId = String(t.id);
    const data = { ...canvasDiscussionTopicToRow(t), isAnnouncement };
    if (isAnnouncement && known.size > 0 && !known.has(canvasId) && data.postedAt && data.postedAt.getTime() > recentCutoff) {
      fresh.push(announcementPush(courseNames.get(courseId) ?? "New announcement", t.title, t.message ?? null));
    }
    known.add(canvasId);
    await prisma.discussionTopic.upsert({
      where: { userId_canvasId: { userId, canvasId } },
      create: { userId, courseId, canvasId, ...data },
      update: { courseId, ...data, deletedAt: null },
    });
    return canvasId;
  }

  if (discussionResults) {
    for (const { courseCanvasId, topics } of discussionResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || topics === null) continue;
      const seen: string[] = [];
      for (const t of topics) {
        if (t.is_announcement) continue;
        const id = await upsertTopic(courseId, t, false);
        if (id) seen.push(id);
      }
      await prisma.discussionTopic.updateMany({
        where: { userId, courseId, isAnnouncement: false, deletedAt: null, canvasId: { notIn: seen } },
        data: { deletedAt: new Date() },
      });
    }
  }

  if (announcements) {
    const seen: string[] = [];
    for (const t of announcements) {
      const contextCourseId = t.context_code?.startsWith("course_") ? Number(t.context_code.slice(7)) : null;
      const courseId = contextCourseId != null ? courseIdMap.get(contextCourseId) : undefined;
      if (!courseId) continue;
      const id = await upsertTopic(courseId, t, true);
      if (id) seen.push(id);
    }
    await prisma.discussionTopic.updateMany({
      where: { userId, isAnnouncement: true, deletedAt: null, canvasId: { notIn: seen }, courseId: { in: [...courseIdMap.values()] } },
      data: { deletedAt: new Date() },
    });
  }

  if (fresh.length && (await hasPush(userId))) {
    const batch = fresh.length > 3 ? [{ title: "📣 New announcements", body: `${fresh.length} new posts from your teachers`, url: "/inbox", tag: "ann-batch" }] : fresh;
    for (const p of batch) await sendPush(userId, p);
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

async function syncInbox(userId: string, baseUrl: string, token: string, courseIdMap: Map<number, string>) {
  const conversations = await fetchCanvasConversations(baseUrl, token).catch(() => null);
  await upsertConversations(userId, conversations, courseIdMap, (id) => fetchCanvasConversationDetail(baseUrl, token, id));
}
