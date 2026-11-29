import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { upsertCoursesAndAssignments, upsertDiscussionsAndAnnouncements } from "@/lib/canvas/sync";
import { adoptCanvasEmail } from "@/lib/canvas/profile-email";
import { upsertConversations, upsertCanvasEvents } from "@/lib/canvas/inbox-sync";
import { normalizeCanvasBaseUrl } from "@/lib/canvas/client";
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
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json();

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

    await prisma.canvasConnection.upsert({
      where: { userId: user.id },
      create: { userId: user.id, baseUrl, connectionSource: "extension", lastSyncStatus: "running" },
      update: { baseUrl, connectionSource: "extension", lastSyncStatus: "running", lastSyncError: null },
    });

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
      data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null },
    });

    return NextResponse.json({ coursesFound: courses.length, assignmentsFound, created, updated });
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
