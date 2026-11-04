import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { searchScore } from "@/lib/search-score";

/**
 * Server side of the search sheet: people, class files, class pages and
 * calendar events (everything else is searched instantly in the browser
 * from data that's already loaded). Matching happens here in JS so it's
 * case-insensitive on every database: Postgres `contains` is
 * case-sensitive, which made "smith" miss "Ms. Smith" in production.
 */
const COURSE = { id: true, name: true, courseCode: true, color: true } as const;

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) return NextResponse.json({ people: [], files: [], pages: [], events: [] });
    const active = { isActive: true, archived: false };
    const soon = new Date(Date.now() - 30 * 86400_000);

    const [roster, files, pages, canvasEvents, docketEvents] = await Promise.all([
      prisma.coursePerson.findMany({ where: { userId: user.id, deletedAt: null, course: active }, select: { id: true, name: true, role: true, avatarUrl: true, courseId: true, course: { select: COURSE } }, take: 3000 }),
      prisma.courseFile.findMany({ where: { userId: user.id, deletedAt: null, course: active }, select: { id: true, canvasId: true, displayName: true, contentType: true, canvasUpdatedAt: true, course: { select: COURSE } }, take: 4000 }),
      prisma.coursePage.findMany({ where: { userId: user.id, deletedAt: null, published: true, course: active }, select: { id: true, title: true, courseId: true, canvasUpdatedAt: true, course: { select: COURSE } }, take: 2000 }),
      prisma.canvasEvent.findMany({ where: { userId: user.id, deletedAt: null, startAt: { gte: soon } }, select: { id: true, title: true, startAt: true, allDay: true, location: true, course: { select: COURSE } }, take: 2000 }),
      prisma.docketEvent.findMany({ where: { userId: user.id, startAt: { gte: soon } }, select: { id: true, title: true, startAt: true, allDay: true, location: true }, take: 2000 }).catch(() => []),
    ]);

    const top = <T,>(rows: T[], text: (r: T) => string, n: number, boost: (r: T) => number = () => 0) =>
      rows.map((r) => ({ r, s: searchScore(text(r), q) })).filter((x) => x.s > 0).sort((a, b) => b.s + boost(b.r) - (a.s + boost(a.r))).slice(0, n).map((x) => ({ ...x.r, score: x.s }));

    const people = top(roster, (p) => p.name, 12, (p) => (p.role === "teacher" ? 5 : 0));
    return NextResponse.json({
      people,
      files: top(files, (f) => f.displayName, 8),
      pages: top(pages, (p) => p.title, 8),
      events: top(
        [...canvasEvents.map((e) => ({ ...e, source: "canvas" as const })), ...docketEvents.map((e) => ({ ...e, course: null, source: "docket" as const }))],
        (e) => e.title,
        8,
        // Coming up beats already happened.
        (e) => (e.startAt && e.startAt.getTime() >= Date.now() ? 6 : 0)
      ),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
