import { after, NextRequest, NextResponse } from "next/server";
import { flushCanvasEmailsFor } from "@/lib/canvas-email/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/auth";
import { upsertCoursesAndAssignments, upsertDiscussionsAndAnnouncements } from "@/lib/canvas/sync";
import { adoptCanvasEmail } from "@/lib/canvas/profile-email";
import { upsertConversations, upsertCanvasEvents } from "@/lib/canvas/inbox-sync";
import { normalizeCanvasBaseUrl } from "@/lib/canvas/client";
import { extensionPushMode } from "@/lib/canvas/source";
import { restoreKeyConnection } from "@/lib/canvas/key-restore";
import type { CanvasCourse, CanvasAssignment, CanvasDiscussionTopic, CanvasConversation, CanvasConversationMessage, CanvasCalendarEvent } from "@/lib/canvas/client";

export const maxDuration = 60;

/**
 * The other half of /extension — the Chrome extension reads Canvas
 * courses/assignments directly from the browser using the student's own
 * ambient Canvas session (no API token anywhere) and pushes the raw
 * results here. Auth is just the student's normal Docket session cookie,
 * which rides along automatically because the extension's background
 * fetch has host_permissions for this origin and uses credentials:
 * "include" — the same reason it doesn't need its own login step.
 */
// The extension pushes on a timer and on every Canvas page load. Older
// installs do that every few minutes, which kept the database awake all day.
// An automatic push within this window of the last one is answered from a
// cookie, without touching the database. Syncs the student asks for
// (x-docket-sync: manual, sent by extension 1.0.5+) always go through.
const AUTO_GAP_MS = 30 * 60_000;
const LAST_COOKIE = "dk_ext_sync";

export async function POST(request: NextRequest) {
  try {
    if (request.headers.get("x-docket-sync") !== "manual") {
      const [uid, at, coursesFound, assignmentsFound] = (request.cookies.get(LAST_COOKIE)?.value ?? "").split(".");
      if (uid && Date.now() - Number(at) < AUTO_GAP_MS && uid === (await getSessionUserId())) {
        return NextResponse.json({ skipped: true, coursesFound: Number(coursesFound) || 0, assignmentsFound: Number(assignmentsFound) || 0, created: 0, updated: 0 });
      }
    }
    const user = await requireUser();
    const body = await request.json();
    // Connect sends the classes alone first (extension 1.1.1+), so Docket
    // can show them while it reads every class's work: still "running".
    const partial = request.headers.get("x-docket-partial") === "1";

    if (typeof body?.baseUrl !== "string" || !Array.isArray(body?.courses) || typeof body?.assignmentsByCourse !== "object") {
      return jsonError("Malformed sync payload", 422);
    }
    const baseUrl = normalizeCanvasBaseUrl(body.baseUrl);
    if (typeof body.profileEmail === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.profileEmail)) {
      await adoptCanvasEmail(user.id, body.profileEmail.toLowerCase());
    }
    const courses = body.courses as CanvasCourse[];
    // null for a course = that request failed in the browser; the course's
    // data is then left untouched rather than treated as empty.
    const assignmentsByCourse = body.assignmentsByCourse as Record<string, CanvasAssignment[] | null>;
    const discussionsByCourse = (body.discussionsByCourse ?? null) as Record<string, CanvasDiscussionTopic[] | null> | null;
    const announcements = Array.isArray(body.announcements) ? (body.announcements as CanvasDiscussionTopic[]) : null;

    // A push never takes the place of a Canvas key for the same school: it
    // just brings in fresh data (see extensionPushMode).
    const existing = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { connectionSource: true, encryptedToken: true, baseUrl: true } });
    let mode = extensionPushMode(existing, baseUrl);
    if (mode === "probe") mode = (await restoreKeyConnection(user.id, baseUrl, existing!.encryptedToken!)) ? "keep" : "extension";
    if (mode === "keep") {
      await prisma.canvasConnection.update({ where: { userId: user.id }, data: { lastSyncStatus: "running", lastSyncError: null } });
    } else {
      await prisma.canvasConnection.upsert({
        where: { userId: user.id },
        create: { userId: user.id, baseUrl, connectionSource: "extension", lastSyncStatus: "running" },
        // Replacing a Calendar Feed connection drops its saved feed link.
        update: { baseUrl, connectionSource: "extension", encryptedRefreshToken: null, tokenExpiresAt: null, lastSyncStatus: "running", lastSyncError: null },
      });
    }

    const { created, updated, assignmentsFound, courseIdMap } = await upsertCoursesAndAssignments(user.id, courses, async (courseId) => {
      const list = assignmentsByCourse[String(courseId)];
      if (!list) throw new Error("not fetched");
      return list;
    });

    await upsertDiscussionsAndAnnouncements(
      user.id,
      courseIdMap,
      discussionsByCourse
        ? courses.map((c) => ({ courseCanvasId: c.id, topics: discussionsByCourse[String(c.id)] ?? null }))
        : null,
      announcements
    );

    type Detail = { messages: CanvasConversationMessage[]; participants: { id: number; name: string }[] };
    await upsertConversations(
      user.id,
      Array.isArray(body.conversations) ? (body.conversations as CanvasConversation[]) : null,
      courseIdMap,
      null,
      (body.conversationDetails ?? {}) as Record<string, Detail | null>
    );
    await upsertCanvasEvents(user.id, Array.isArray(body.calendarEvents) ? (body.calendarEvents as CanvasCalendarEvent[]) : null, courseIdMap);

    await prisma.canvasConnection.update({
      where: { userId: user.id },
      data: partial ? { lastSyncStatus: "running", lastSyncError: null } : { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null },
    });

    // Extension connections never go through the server's own sync, so
    // held Canvas emails (quiet hours, digest) go out from here.
    after(() => flushCanvasEmailsFor(user.id));
    const res = NextResponse.json({ coursesFound: courses.length, assignmentsFound, created, updated });
    if (!partial) res.cookies.set(LAST_COOKIE, `${user.id}.${Date.now()}.${courses.length}.${assignmentsFound}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/extension", maxAge: 86400 });
    return res;
  } catch (err) {
    // Don't leave the connection stuck on "running" after a failed push.
    const session = await requireUser().catch(() => null);
    if (session) {
      await prisma.canvasConnection.updateMany({
        where: { userId: session.id, lastSyncStatus: "running" },
        data: { lastSyncStatus: "error", lastSyncError: err instanceof Error ? err.message : "Sync failed" },
      }).catch(() => {});
    }
    return handleApiError(err);
  }
}
