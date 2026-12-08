/*
 * Canvas through its Calendar Feed: the zero-friction connection.
 *
 * Stored as a CanvasConnection with connectionSource "ical". The feed URL
 * (a secret: anyone with it can read the calendar) is encrypted in
 * `encryptedRefreshToken`, so it lives and dies with the connection and no
 * schema change was needed. `encryptedToken` stays null, which every
 * write-back path already treats as "can't write to Canvas" (like the
 * extension). Connecting any other way later replaces it.
 */
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { fetchFeedText, IcsFeedError } from "@/lib/ics-calendar";
import { UnsafeUrlError } from "@/lib/net-guard";
import { normalizeCanvasBaseUrl } from "@/lib/canvas/client";
import { classifyPaste, pasteHint } from "@/lib/canvas/feed-link";
import { keepForImport, parseCanvasFeed } from "@/lib/canvas/ical-feed";
import { upsertCoursesAndAssignments } from "@/lib/canvas/sync";
import { upsertCanvasEvents } from "@/lib/canvas/inbox-sync";
import { DateTime } from "luxon";

export const FEED_SOURCE = "ical";

export class FeedLinkError extends Error {
  status = 422;
}

/** Reads the feed, turning every failure into a sentence a student can act on. */
async function readFeed(url: string): Promise<string> {
  try {
    const raw = await fetchFeedText(url);
    if (!/BEGIN:VCALENDAR/i.test(raw.slice(0, 2000))) throw new FeedLinkError("That link opened a web page, not your calendar feed. Copy the Calendar Feed link again from Canvas.");
    return raw;
  } catch (err) {
    if (err instanceof FeedLinkError) throw err;
    if (err instanceof IcsFeedError && /doesn't exist|private/.test(err.message)) throw new FeedLinkError("Canvas didn't recognize that feed link. It may have been reset. Open Calendar Feed in Canvas and copy it again.");
    if (err instanceof IcsFeedError || err instanceof UnsafeUrlError) throw new FeedLinkError(err.message);
    throw new FeedLinkError("Couldn't reach your Canvas right now. Try again in a moment.");
  }
}

/** Exported for scripts and tests; the routes go through connect/sync below. */
export async function importFeed(userId: string, host: string, raw: string): Promise<{ courses: number; assignments: number }> {
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  const timezone = owner?.timezone || "America/New_York";
  const feed = parseCanvasFeed(raw, { host, timezone });
  // Keep the real class names when Docket already has them (from an
  // earlier token connection); the feed only knows the short label.
  const stored = await prisma.course.findMany({ where: { userId }, select: { canvasId: true, name: true, courseCode: true } });
  const byId = new Map(stored.map((c) => [c.canvasId, c]));
  const courses = feed.courses.map((c) => {
    const s = byId.get(String(c.id));
    return s ? { ...c, name: s.name, course_code: s.courseCode ?? c.course_code } : c;
  });
  const known = new Set((await prisma.assignment.findMany({ where: { userId }, select: { canvasId: true } })).map((a) => a.canvasId));
  const since = DateTime.now().setZone(timezone).startOf("day").toJSDate();
  const { assignmentsFound, courseIdMap } = await upsertCoursesAndAssignments(userId, courses, async (id) =>
    (feed.assignmentsByCourse.get(id) ?? []).filter((a) => keepForImport(a, { since, known }))
  );
  await upsertCanvasEvents(userId, feed.events, courseIdMap).catch(() => {});
  return { courses: courses.length, assignments: assignmentsFound };
}

/** Connects Canvas from a pasted feed link. Nothing is saved unless the feed reads. */
export async function connectCanvasFeed(userId: string, pasted: string): Promise<{ courses: number; assignments: number; host: string }> {
  const kind = classifyPaste(pasted);
  if (kind.kind !== "feed") throw new FeedLinkError(pasteHint(kind) ?? "Paste the Calendar Feed link from Canvas.");
  const raw = await readFeed(kind.url);
  const baseUrl = normalizeCanvasBaseUrl(`https://${kind.host}`);
  const data = { baseUrl, encryptedToken: null, encryptedRefreshToken: encryptSecret(kind.url), tokenExpiresAt: null, connectionSource: FEED_SOURCE, canvasUserId: null, lastSyncStatus: "running", lastSyncError: null };
  await prisma.canvasConnection.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  try {
    const counts = await importFeed(userId, kind.host, raw);
    await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null } });
    return { ...counts, host: kind.host };
  } catch (err) {
    await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncStatus: "error", lastSyncError: err instanceof Error ? err.message : "Import failed" } }).catch(() => {});
    throw err;
  }
}

/** A later sync of a feed connection (cron, the Sync button, page polling). */
export async function syncCanvasFeedForUser(userId: string, { minGapMs = 0 }: { minGapMs?: number } = {}): Promise<{ status: "success" | "error"; coursesFound: number; assignmentsFound: number; errorMessage?: string }> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection || connection.connectionSource !== FEED_SOURCE || !connection.encryptedRefreshToken) {
    return { status: "error", coursesFound: 0, assignmentsFound: 0, errorMessage: "No calendar feed connected" };
  }
  if (minGapMs && connection.lastSyncStatus === "success" && connection.lastSyncedAt && Date.now() - connection.lastSyncedAt.getTime() < minGapMs) {
    return { status: "success", coursesFound: 0, assignmentsFound: 0 };
  }
  try {
    const url = decryptSecret(connection.encryptedRefreshToken);
    const host = new URL(url).hostname;
    const { courses, assignments } = await importFeed(userId, host, await readFeed(url));
    await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null } });
    return { status: "success", coursesFound: courses, assignmentsFound: assignments };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't read your Canvas calendar feed";
    await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncStatus: "error", lastSyncError: message } });
    return { status: "error", coursesFound: 0, assignmentsFound: 0, errorMessage: message };
  }
}
