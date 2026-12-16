import { prisma } from "@/lib/prisma";
import { browserModuleItemUrl } from "@/lib/canvas/links";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { adoptCanvasEmail } from "@/lib/canvas/profile-email";
import { upsertConversations, upsertCanvasEvents } from "@/lib/canvas/inbox-sync";
import { notifyNewSubmissionComments } from "@/lib/canvas/comment-notify";
import { queueCanvasEmails } from "@/lib/canvas-email/server";
import { plainSnippet, type CanvasEmailItem } from "@/lib/canvas-email/rules";
import { notifyAssignmentChanges } from "@/lib/canvas/change-notify";
import { classBadgeLabels, courseCodeOverrides } from "@/lib/workspace-appearance";
import { announcementPush, hasPush, sendPush, type PushPayload } from "@/lib/push";
import { planWrites, runBatched, without } from "@/lib/canvas/write-changed";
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
  const courses = await upsertCourses(userId, canvasCourses);
  const work = await upsertAssignmentsForCourses(userId, courses.courseIdMap, canvasCourses.map((cc) => cc.id), getAssignments);
  return { courseIdMap: courses.courseIdMap, created: courses.created + work.created, updated: courses.updated + work.updated, assignmentsFound: work.assignmentsFound };
}

/** The class list half of a sync: every course Canvas listed is written,
 * dropped classes are retired. Returns Canvas course id -> Docket Course.id
 * for the courses Canvas listed. The first import (lib/canvas/import.ts)
 * runs this once, then fetches assignments a few classes at a time. */
export async function upsertCourses(userId: string, canvasCourses: CanvasCourse[]) {
  let created = 0;
  let updated = 0;
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const legacyCodes = courseCodeOverrides(account?.workspaceEmoji);
  const badgeLabels = classBadgeLabels(account?.workspaceEmoji);
  let migratedLabels = false;

  // courseId -> Docket Course.id, needed to scope assignment upserts
  const courseIdMap = new Map<number, string>();

    // Syllabi aren't read back to compare (each is a page of HTML, and this
    // runs every light sync): the database compares them itself below.
    const storedCourses = await prisma.course.findMany({ where: { userId }, omit: { syllabusBody: true } });
    const storedByCanvasId = new Map(storedCourses.map((c) => [c.canvasId, c]));
    const courseRows = [];
    for (const cc of canvasCourses) {
      // Canvas returns a minimal stub — just { id, access_restricted_by_date:
      // true } with no name/course_code/workflow_state at all — for a course
      // the student can technically see in the list but can't actually open
      // (not started yet, view window over, etc). Nothing usable to sync.
      if (!cc.name) continue;

      const existing = storedByCanvasId.get(String(cc.id));
      if (existing && legacyCodes[existing.id] && badgeLabels[existing.id] === undefined) {
        badgeLabels[existing.id] = legacyCodes[existing.id];
        delete legacyCodes[existing.id];
        migratedLabels = true;
      }
      const studentEnrollment = cc.enrollments?.find((e) => e.type === "student") ?? cc.enrollments?.[0] ?? null;
      courseRows.push({
        userId,
        canvasId: String(cc.id),
        name: cc.name,
        courseCode: cc.course_code ?? null,
        term: cc.term?.name ?? null,
        isActive: isCurrentCanvasCourse(cc),
        currentGrade: studentEnrollment?.computed_current_grade ?? null,
        currentScore: studentEnrollment?.computed_current_score ?? null,
        finalGrade: studentEnrollment?.computed_final_grade ?? null,
        finalScore: studentEnrollment?.computed_final_score ?? null,
        syllabusBody: cc.syllabus_body ?? null,
      });
    }
    const coursePlan = planWrites(storedCourses, courseRows, (r) => r.canvasId, (r) => without(r, "syllabusBody"));
    // A class the student dropped is in neither of Canvas's lists any more,
    // so nothing above touches it and it stayed "current" forever, with its
    // old assignments still due on Today. Retire it like a finished class.
    // An empty list is never trusted (Canvas hiccup, not "dropped everything").
    const listed = new Set(courseRows.map((r) => r.canvasId));
    const dropped = courseRows.length ? storedCourses.filter((c) => c.isActive && !listed.has(c.canvasId)).map((c) => c.id) : [];
    if (dropped.length) await prisma.course.updateMany({ where: { id: { in: dropped } }, data: { isActive: false } });
    const newCourses = coursePlan.creates.length ? await prisma.course.createManyAndReturn({ data: coursePlan.creates }) : [];
    await runBatched(coursePlan.updates.map(([id, data]) => prisma.course.update({ where: { id }, data })));
    // Each syllabus goes to the database, which only writes it if it changed,
    // so nothing has to be read back out to find that out.
    const fresh = new Set(newCourses.map((c) => c.canvasId));
    await runBatched(
      courseRows
        .filter((row) => !fresh.has(row.canvasId))
        .map((row) =>
          row.syllabusBody == null
            ? prisma.course.updateMany({ where: { userId, canvasId: row.canvasId, syllabusBody: { not: null } }, data: { syllabusBody: null } })
            : prisma.course.updateMany({ where: { userId, canvasId: row.canvasId, OR: [{ syllabusBody: null }, { syllabusBody: { not: row.syllabusBody } }] }, data: { syllabusBody: row.syllabusBody } })
        )
    );
    created += newCourses.length;
    updated += coursePlan.updates.length;
    for (const c of [...storedCourses, ...newCourses]) {
      const canvasNumber = Number(c.canvasId);
      if (courseRows.some((r) => r.canvasId === c.canvasId)) courseIdMap.set(canvasNumber, c.id);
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

    return { courseIdMap, created, updated };
}

/** The assignments half: fetches each course's assignments (a few at a
 * time) and writes what changed. Only the courses passed in are touched. */
export async function upsertAssignmentsForCourses(
  userId: string,
  courseIdMap: Map<number, string>,
  courseCanvasIds: number[],
  getAssignments: (courseId: number) => Promise<CanvasAssignment[]>,
  concurrency = COURSE_CONCURRENCY,
) {
    let created = 0;
    let updated = 0;
    let assignmentsFound = 0;
    // A course whose assignments request fails (403/404/timeout) is left
    // exactly as it was: its assignments are neither updated nor treated
    // as removed. Only courses that actually answered take part in the
    // "no longer on Canvas → soft delete" cleanup below.
    const okCourseCanvasIds = new Set<string>();
    const failed: number[] = [];
    const assignmentResults = await mapWithConcurrency(courseCanvasIds, concurrency, async (id) => {
      try {
        const assignments = await getAssignments(id);
        okCourseCanvasIds.add(String(id));
        return { courseCanvasId: id, assignments };
      } catch {
        failed.push(id);
        return { courseCanvasId: id, assignments: [] as CanvasAssignment[] };
      }
    });

    const seenAssignmentCanvasIds = new Set<string>();
    const assignmentRows = [];
    for (const { courseCanvasId, assignments } of assignmentResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId) continue;
      for (const a of assignments) {
        if (a.workflow_state === "deleted") continue;
        assignmentsFound++;
        const canvasId = String(a.id);
        seenAssignmentCanvasIds.add(canvasId);
        assignmentRows.push({ userId, courseId, canvasId, ...canvasAssignmentToRow(a), deletedAt: null as Date | null });
      }
    }
    // Only the columns sync owns are compared, so user fields (starred,
    // notes, priority...) never count as a change and are never touched.
    // Descriptions aren't read back to compare (that was most of the
    // database's network transfer): Canvas bumps updated_at whenever an
    // assignment is edited, so an unchanged stamp means an unchanged
    // description, and a changed stamp just rewrites it.
    const storedAssignments = await prisma.assignment.findMany({
      where: { userId, canvasId: { in: [...seenAssignmentCanvasIds] } },
      omit: { description: true },
    });
    const assignmentStamps = new Map(storedAssignments.map((a) => [a.canvasId, a.canvasUpdatedAt?.getTime() ?? null]));
    const assignmentPlan = planWrites(storedAssignments, assignmentRows, (r) => r.canvasId, (r) =>
      assignmentStamps.get(r.canvasId) === (r.canvasUpdatedAt?.getTime() ?? null) && r.canvasUpdatedAt ? without(r, "userId", "canvasId", "description") : without(r, "userId", "canvasId")
    );
    if (assignmentPlan.creates.length) await prisma.assignment.createMany({ data: assignmentPlan.creates });
    await runBatched(assignmentPlan.updates.map(([id, data]) => prisma.assignment.update({ where: { id }, data })));
    created += assignmentPlan.creates.length;
    updated += assignmentPlan.updates.length;
    // Grades, new work, moved due dates and so on become notifications.
    await notifyAssignmentChanges(
      userId,
      storedAssignments.map((x) => ({ id: x.id, canvasId: x.canvasId, score: x.score, grade: x.grade, dueAt: x.dueAt, excused: x.excused, missingFlag: x.missingFlag, name: x.name, pointsPossible: x.pointsPossible })),
      assignmentRows
    ).catch(() => {});

    await prisma.assignment.updateMany({
      where: {
        userId,
        canvasId: { notIn: [...seenAssignmentCanvasIds] },
        deletedAt: null,
        course: { canvasId: { in: [...okCourseCanvasIds] } },
      },
      data: { deletedAt: new Date() },
    });

    return { created, updated, assignmentsFound, failed };
}

/** How long an import can go without a step before other syncs stop
 * waiting for it (the tab that drove it was closed, say). */
export const IMPORT_IDLE_MS = 2 * 60_000;

/** A first import (lib/canvas/import.ts) is bringing classes in a few at a
 * time: the other syncs wait for it instead of fetching everything at once
 * (which is what ran past Vercel's 60 s limit on big schedules). */
export async function importActive(userId: string): Promise<boolean> {
  const n = await prisma.syncLog.count({ where: { userId, status: "importing", finishedAt: { gte: new Date(Date.now() - IMPORT_IDLE_MS) } } });
  return n > 0;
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
  // A Calendar Feed connection reads its .ics link instead of the API.
  if (connection.connectionSource === "ical") {
    const { syncCanvasFeedForUser } = await import("@/lib/canvas/ical-sync");
    // Polled every ~30s: the feed is read at most every 5 minutes.
    const r = await syncCanvasFeedForUser(userId, { minGapMs: 5 * 60_000 });
    return { status: r.status, assignmentsFound: r.assignmentsFound, errorMessage: r.errorMessage };
  }
  if (await importActive(userId)) return { status: "success", assignmentsFound: 0 };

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

/** `assignments: false`: the class list and everything around the work
 * (announcements, discussions, inbox, events, people, files, modules,
 * pages) but not the assignments themselves, for right after the first
 * import brought those in. */
export async function syncCanvasForUser(userId: string, { assignments: withAssignments = true }: { assignments?: boolean } = {}): Promise<SyncResult> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection) {
    return { status: "error", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0, errorMessage: "No Canvas connection" };
  }
  // See syncCanvasAssignmentsLight — an extension connection has no token
  // to pull with; its data arrives pushed from the extension instead.
  if (connection.connectionSource === "extension") {
    return { status: "success", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0 };
  }
  if (connection.connectionSource === "ical") {
    const { syncCanvasFeedForUser } = await import("@/lib/canvas/ical-sync");
    const r = await syncCanvasFeedForUser(userId);
    return { status: r.status, coursesFound: r.coursesFound, assignmentsFound: r.assignmentsFound, created: 0, updated: 0, errorMessage: r.errorMessage };
  }

  if (withAssignments && (await importActive(userId))) {
    return { status: "success", coursesFound: 0, assignmentsFound: 0, created: 0, updated: 0 };
  }
  // A sync cut off by the function time limit never finished its log:
  // close those out so nothing reads as running forever.
  await prisma.syncLog.updateMany({
    where: { userId, status: "running", startedAt: { lt: new Date(Date.now() - 10 * 60_000) } },
    data: { status: "error", finishedAt: new Date(), errorMessage: "Stopped: ran out of time" },
  }).catch(() => {});
  const log = await prisma.syncLog.create({ data: { userId, status: "running" } });
  await prisma.canvasConnection.update({
    where: { userId },
    data: { lastSyncStatus: "running", lastSyncError: null },
  });

  try {
    const token = await getFreshCanvasToken(connection);
    const canvasCourses = await fetchCanvasCourses(connection.baseUrl, token);
    const { courseIdMap, created, updated, assignmentsFound } = withAssignments
      ? await upsertCoursesAndAssignments(userId, canvasCourses, (courseId) => fetchCanvasAssignments(connection.baseUrl, token, courseId))
      : { ...(await upsertCourses(userId, canvasCourses)), assignmentsFound: 0 };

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
    // Everything a student looks at daily is in now. Record that before the
    // slower roster/files/modules/pages pass, so a big schedule that runs
    // out of time below still shows as synced instead of stuck on "running".
    await prisma.canvasConnection.update({
      where: { userId },
      data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null },
    });

    // Roster (people) per course.
    const peopleResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const people = await fetchCanvasCourseUsers(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, people };
    });

    const peopleRows = [];
    for (const { courseCanvasId, people } of peopleResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !people) continue;
      for (const p of people) {
        peopleRows.push({
          userId,
          courseId,
          canvasId: String(p.id),
          name: p.name,
          sortableName: p.sortable_name ?? null,
          avatarUrl: p.avatar_url ?? null,
          role: canvasEnrollmentRole(p),
          deletedAt: null as Date | null,
        });
      }
    }
    const okPeopleCourses = peopleResults.filter((r) => r.people).map((r) => courseIdMap.get(r.courseCanvasId)).filter((id): id is string => Boolean(id));
    const storedPeople = await prisma.coursePerson.findMany({ where: { userId, courseId: { in: okPeopleCourses } } });
    const personKey = (r: { courseId: string; canvasId: string }) => `${r.courseId}:${r.canvasId}`;
    const peoplePlan = planWrites(storedPeople, peopleRows, personKey, (r) => without(r, "userId", "courseId", "canvasId"));
    const seenPeople = new Set(peopleRows.map(personKey));
    const stalePeople = storedPeople.filter((p) => !p.deletedAt && !seenPeople.has(personKey(p))).map((p) => p.id);
    if (peoplePlan.creates.length) await prisma.coursePerson.createMany({ data: peoplePlan.creates });
    await runBatched([
      ...peoplePlan.updates.map(([id, data]) => prisma.coursePerson.update({ where: { id }, data })),
      ...(stalePeople.length ? [prisma.coursePerson.updateMany({ where: { id: { in: stalePeople } }, data: { deletedAt: new Date() } })] : []),
    ]);

    // Files per course.
    const fileResults = await mapWithConcurrency(canvasCourses, COURSE_CONCURRENCY, async (cc) => {
      const files = await fetchCanvasCourseFiles(connection.baseUrl, token, cc.id).catch(() => null);
      return { courseCanvasId: cc.id, files };
    });

    const seenFileCanvasIds = new Set<string>();
    const fileRows = [];
    for (const { courseCanvasId, files } of fileResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !files) continue;
      for (const f of files) {
        const canvasId = String(f.id);
        seenFileCanvasIds.add(canvasId);
        fileRows.push({
          userId,
          courseId,
          canvasId,
          displayName: f.display_name,
          url: f.url,
          contentType: f["content-type"] ?? null,
          size: f.size ?? null,
          canvasUpdatedAt: f.updated_at ? new Date(f.updated_at) : null,
          deletedAt: null as Date | null,
        });
      }
    }
    const storedFiles = await prisma.courseFile.findMany({ where: { userId, canvasId: { in: [...seenFileCanvasIds] } } });
    const filePlan = planWrites(storedFiles, fileRows, (r) => r.canvasId, (r) => without(r, "userId", "canvasId"));
    if (filePlan.creates.length) await prisma.courseFile.createMany({ data: filePlan.creates });
    await runBatched(filePlan.updates.map(([id, data]) => prisma.courseFile.update({ where: { id }, data })));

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
    const moduleRows = [];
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
          // An External URL item links straight to its site. Canvas's html_url
          // for these is an API redirect a browser can't open.
          htmlUrl: (i.type === "ExternalUrl" && i.external_url) || browserModuleItemUrl(i.html_url),
          position: i.position,
          published: i.published ?? true,
          contentId: i.content_id ?? null,
          completionRequirementType: i.completion_requirement?.type ?? null,
          completionDone: i.completion_requirement?.completed ?? null,
        }));
        moduleRows.push({
          userId,
          courseId,
          canvasId,
          name: m.name,
          position: m.position,
          state: m.state ?? null,
          itemsJson: JSON.stringify(items),
          deletedAt: null as Date | null,
        });
      }
    }
    const storedModules = await prisma.courseModule.findMany({ where: { userId, canvasId: { in: [...seenModuleCanvasIds] } } });
    const modulePlan = planWrites(storedModules, moduleRows, (r) => r.canvasId, (r) => without(r, "userId", "canvasId"));
    if (modulePlan.creates.length) await prisma.courseModule.createMany({ data: modulePlan.creates });
    await runBatched(modulePlan.updates.map(([id, data]) => prisma.courseModule.update({ where: { id }, data })));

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

    const pageRows = [];
    for (const { courseCanvasId, pages } of pageResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || !pages) continue;
      for (const p of pages) {
        pageRows.push({
          userId,
          courseId,
          canvasId: p.url,
          title: p.title,
          htmlUrl: p.html_url,
          published: p.published,
          canvasUpdatedAt: p.updated_at ? new Date(p.updated_at) : null,
          deletedAt: null as Date | null,
        });
      }
    }
    const okPageCourses = pageResults.filter((r) => r.pages).map((r) => courseIdMap.get(r.courseCanvasId)).filter((id): id is string => Boolean(id));
    // Page bodies are cached separately on first open; sync never compares them.
    const storedPages = await prisma.coursePage.findMany({ where: { userId, courseId: { in: okPageCourses } }, omit: { body: true } });
    const pageKey = (r: { courseId: string; canvasId: string }) => `${r.courseId}:${r.canvasId}`;
    const pagePlan = planWrites(storedPages, pageRows, pageKey, (r) => without(r, "userId", "courseId", "canvasId"));
    const seenPages = new Set(pageRows.map(pageKey));
    const stalePages = storedPages.filter((p) => !p.deletedAt && !seenPages.has(pageKey(p))).map((p) => p.id);
    if (pagePlan.creates.length) await prisma.coursePage.createMany({ data: pagePlan.creates });
    await runBatched([
      ...pagePlan.updates.map(([id, data]) => prisma.coursePage.update({ where: { id }, data })),
      ...(stalePages.length ? [prisma.coursePage.updateMany({ where: { id: { in: stalePages } }, data: { deletedAt: new Date() } })] : []),
    ]);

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
  // Like assignments: the (long) message isn't read back; an unchanged
  // Canvas stamp means it's unchanged.
  const storedTopics = await prisma.discussionTopic.findMany({ where: { userId }, omit: { message: true } });
  const topicStamps = new Map(storedTopics.map((t) => [t.canvasId, t.canvasUpdatedAt?.getTime() ?? null]));
  const known = new Set(storedTopics.map((t) => t.canvasId));
  const hadAny = known.size > 0;
  const courseNames = new Map(
    (await prisma.course.findMany({ where: { userId }, select: { id: true, name: true, courseCode: true } })).map((c) => [c.id, c.courseCode ?? c.name])
  );
  const fresh: PushPayload[] = [];
  const emails: CanvasEmailItem[] = [];
  const recentCutoff = Date.now() - 6 * 3600_000;
  const rows: (ReturnType<typeof canvasDiscussionTopicToRow> & { userId: string; courseId: string; canvasId: string; deletedAt: Date | null })[] = [];

  function addTopic(courseId: string, t: CanvasDiscussionTopic, isAnnouncement: boolean) {
    if (t.workflow_state === "deleted") return null;
    const canvasId = String(t.id);
    const data = { ...canvasDiscussionTopicToRow(t), isAnnouncement };
    if (isAnnouncement && hadAny && !known.has(canvasId) && data.postedAt && data.postedAt.getTime() > recentCutoff) {
      fresh.push(announcementPush(courseNames.get(courseId) ?? "New announcement", t.title, t.message ?? null));
      const course = courseNames.get(courseId) ?? "your class";
      emails.push({ key: `ann:${canvasId}`, kind: "announcement", title: `${course}: ${t.title}`, body: plainSnippet(t.message ?? "", 280) || t.title, course, path: "/inbox", at: new Date().toISOString() });
    }
    known.add(canvasId);
    rows.push({ userId, courseId, canvasId, ...data, deletedAt: null });
    return canvasId;
  }

  const staleOps = [];
  if (discussionResults) {
    for (const { courseCanvasId, topics } of discussionResults) {
      const courseId = courseIdMap.get(courseCanvasId);
      if (!courseId || topics === null) continue;
      const seen: string[] = [];
      for (const t of topics) {
        if (t.is_announcement) continue;
        const id = addTopic(courseId, t, false);
        if (id) seen.push(id);
      }
      staleOps.push(
        prisma.discussionTopic.updateMany({
          where: { userId, courseId, isAnnouncement: false, deletedAt: null, canvasId: { notIn: seen } },
          data: { deletedAt: new Date() },
        })
      );
    }
  }

  if (announcements) {
    const seen: string[] = [];
    for (const t of announcements) {
      const contextCourseId = t.context_code?.startsWith("course_") ? Number(t.context_code.slice(7)) : null;
      const courseId = contextCourseId != null ? courseIdMap.get(contextCourseId) : undefined;
      if (!courseId) continue;
      const id = addTopic(courseId, t, true);
      if (id) seen.push(id);
    }
    staleOps.push(
      prisma.discussionTopic.updateMany({
        where: { userId, isAnnouncement: true, deletedAt: null, canvasId: { notIn: seen }, courseId: { in: [...courseIdMap.values()] } },
        data: { deletedAt: new Date() },
      })
    );
  }

  const plan = planWrites(storedTopics, rows, (r) => r.canvasId, (r) =>
    r.canvasUpdatedAt && topicStamps.get(r.canvasId) === r.canvasUpdatedAt.getTime() ? without(r, "userId", "canvasId", "message") : without(r, "userId", "canvasId")
  );
  if (plan.creates.length) await prisma.discussionTopic.createMany({ data: plan.creates });
  await runBatched([...plan.updates.map(([id, data]) => prisma.discussionTopic.update({ where: { id }, data })), ...staleOps]);

  await queueCanvasEmails(userId, emails);
  if (fresh.length && (await hasPush(userId))) {
    const batch = fresh.length > 3 ? [{ title: "📣 New announcements", body: `${fresh.length} new posts from your teachers`, url: "/inbox", tag: "ann-batch", kind: "announcements" as const }] : fresh;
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
    message: withAttachments(t.message, t.attachments),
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

const escapeHtml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Files a teacher attached to an announcement or discussion aren't part of
 * its message HTML, so they're appended as a row of links (styled as file
 * chips by `.docket-attachments` in globals.css). Stored inside the message,
 * so no schema change and every place that shows the post gets them. */
function withAttachments(message: string | null, attachments: CanvasDiscussionTopic["attachments"]): string | null {
  const files = (attachments ?? []).filter((a) => a?.url && a.display_name);
  if (!files.length) return message;
  const links = files
    .map((a) => `<a class="docket-file" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.display_name)}</a>`)
    .join("");
  return `${message ?? ""}<div class="docket-attachments">${links}</div>`;
}
