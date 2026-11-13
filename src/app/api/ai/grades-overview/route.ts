import { NextResponse } from "next/server";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { isAiConfigured, overviewGrades } from "@/lib/ai";
import { adminTablesReady } from "@/lib/admin-tables";

export const maxDuration = 30;

/** The Grades page's AI outlook: every current class in one read. Uses the
 * student's own synced scores; nothing is saved. */
export async function POST() {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't set up on this copy of Docket.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;
    const courses = await prisma.course.findMany({
      where: { userId: user.id, isActive: true, archived: false },
      select: { id: true, name: true, courseCode: true, currentScore: true },
    });
    if (!courses.length) return NextResponse.json({ summary: "", focus: "", classes: [] });
    const rows = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, courseId: { in: courses.map((c) => c.id) } },
      select: { courseId: true, name: true, pointsPossible: true, score: true, excused: true, missingFlag: true, submittedAt: true, dueAt: true },
    });
    const now = Date.now();
    const twoWeeks = now + 14 * 86_400_000;
    const input = courses.map((c) => {
      const mine = rows.filter((r) => r.courseId === c.id && !r.excused);
      const scored = mine.filter((r) => r.score != null && r.pointsPossible).sort((a, b) => (b.dueAt?.getTime() ?? 0) - (a.dueAt?.getTime() ?? 0));
      const earned = scored.reduce((n, r) => n + (r.score ?? 0), 0);
      const possible = scored.reduce((n, r) => n + (r.pointsPossible ?? 0), 0);
      return {
        id: c.id,
        name: c.courseCode ?? c.name,
        current: c.currentScore,
        average: possible ? Math.round((earned / possible) * 1000) / 10 : null,
        recent: scored.slice(0, 5).map((r) => `${Math.round(((r.score ?? 0) / (r.pointsPossible ?? 1)) * 100)}%`),
        missing: mine.filter((r) => r.score == null && (r.missingFlag || (!r.submittedAt && r.dueAt && r.dueAt.getTime() < now && r.pointsPossible))).length,
        pending: mine.filter((r) => r.submittedAt && r.score == null).length,
        upcomingPoints: Math.round(mine.filter((r) => r.dueAt && r.dueAt.getTime() >= now && r.dueAt.getTime() <= twoWeeks && !r.submittedAt).reduce((n, r) => n + (r.pointsPossible ?? 0), 0)),
      };
    });
    const overview = await overviewGrades(input);
    if (await adminTablesReady()) {
      const day = new Date().toISOString().slice(0, 10);
      await prisma.aiUsage.upsert({ where: { userId_day: { userId: user.id, day } }, create: { userId: user.id, day, requests: 1, tokensIn: 0, tokensOut: 0 }, update: { requests: { increment: 1 } } }).catch(() => {});
    }
    return NextResponse.json(overview);
  } catch (err) {
    return handleApiError(err);
  }
}
