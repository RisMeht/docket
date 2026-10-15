import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { userForFeedToken } from "@/lib/calendar-feed";
import { buildIcs, type IcsEvent } from "@/lib/ical";

/** The student's due dates, tasks and class events as a subscribable
 * calendar. The link is the credential, so it's unguessable and revocable. */
export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const userId = await userForFeedToken(decodeURIComponent(token).replace(/\.ics$/, ""));
  if (!userId) return new NextResponse("Not found", { status: 404 });

  const from = new Date(Date.now() - 30 * 86400_000);
  const to = new Date(Date.now() + 240 * 86400_000);
  const [assignments, tasks, events] = await Promise.all([
    prisma.assignment.findMany({
      where: { userId, deletedAt: null, hidden: false, dueAt: { gte: from, lte: to }, course: { isActive: true, archived: false } },
      select: { id: true, name: true, dueAt: true, htmlUrl: true, completedOverride: true, submissionStatus: true, course: { select: { name: true, courseCode: true } } },
      take: 800,
    }),
    prisma.task.findMany({ where: { userId, completed: false, dueAt: { gte: from, lte: to } }, select: { id: true, title: true, dueAt: true }, take: 400 }),
    prisma.canvasEvent.findMany({ where: { userId, deletedAt: null, startAt: { gte: from, lte: to } }, select: { id: true, title: true, description: true, startAt: true, endAt: true, allDay: true, location: true, htmlUrl: true }, take: 400 }),
  ]);

  const out: IcsEvent[] = [];
  for (const a of assignments) {
    const done = a.completedOverride === true || a.submissionStatus === "submitted" || a.submissionStatus === "graded";
    out.push({ uid: `a-${a.id}@docket`, summary: `${done ? "✓ " : ""}${a.name} (${a.course.courseCode ?? a.course.name})`, start: a.dueAt!, url: a.htmlUrl });
  }
  for (const t of tasks) out.push({ uid: `t-${t.id}@docket`, summary: t.title, start: t.dueAt! });
  for (const e of events) {
    if (!e.startAt) continue;
    out.push({ uid: `e-${e.id}@docket`, summary: e.title, description: e.description?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), start: e.startAt, end: e.endAt, allDay: e.allDay, location: e.location, url: e.htmlUrl });
  }

  return new NextResponse(buildIcs("Docket", out), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="docket.ics"', "Cache-Control": "private, max-age=900" },
  });
}
