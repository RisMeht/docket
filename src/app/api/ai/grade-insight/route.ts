import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { explainGrade, isAiConfigured } from "@/lib/ai";
import { projectGrade } from "@/lib/grade-projection";
import { adminTablesReady } from "@/lib/admin-tables";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasCourseSubmissions, fetchCanvasOutcomeRollups } from "@/lib/canvas/client";

const bodySchema = z.object({ courseId: z.string().min(1).max(40) });

export const maxDuration = 30;

/** "Explain my grade": the student's own scores for one class, read by the
 * AI into where the grade comes from and the best next move. Nothing saved. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't set up on this copy of Docket.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;
    const { courseId } = bodySchema.parse(await request.json());
    const course = await prisma.course.findUnique({ where: { id: courseId }, select: { userId: true, name: true, courseCode: true, currentScore: true, canvasId: true } });
    if (!course || course.userId !== user.id) return jsonError("Not found", 404);
    const rows = await prisma.assignment.findMany({
      where: { userId: user.id, courseId, deletedAt: null },
      select: { canvasId: true, name: true, pointsPossible: true, score: true, excused: true, missingFlag: true, submissionStatus: true, submittedAt: true, dueAt: true },
    });
    // Rubric scores and the teacher's rubric comments live in Canvas, so fetch
    // this one class's submissions (one call). Best effort: without them the
    // read still works from points.
    const rubric = new Map<string, string>();
    let outcomes: Awaited<ReturnType<typeof fetchCanvasOutcomeRollups>> = [];
    try {
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (connection?.encryptedToken && connection.connectionSource !== "extension") {
        const token = await getFreshCanvasToken(connection);
        const [subs, rolled] = await Promise.all([
          fetchCanvasCourseSubmissions(connection.baseUrl, token, Number(course.canvasId), { history: false }),
          // Standards-based classes grade from learning outcomes.
          fetchCanvasOutcomeRollups(connection.baseUrl, token, Number(course.canvasId)).catch(() => []),
        ]);
        outcomes = rolled;
        for (const sub of subs) {
          const rated = Object.values((sub.rubric_assessment ?? {}) as Record<string, { points?: number | null; comments?: string | null; rating_id?: string | null }>).filter((r) => typeof r?.points === "number" || r?.comments);
          if (!rated.length) continue;
          const pts = rated.reduce((n, r) => n + (r.points ?? 0), 0);
          const notes = rated.map((r) => r.comments?.trim()).filter(Boolean).slice(0, 3).join(" / ");
          const each = rated.map((r) => (typeof r.points === "number" ? r.points : "?")).join("/");
          rubric.set(String(sub.assignment_id), `rubric ${pts} pts across ${rated.length} criteria (${each})${notes ? `, teacher: ${notes.slice(0, 220)}` : ""}`);
        }
      }
    } catch {
      // Canvas unreachable: carry on with points only.
    }
    const now = Date.now();
    const proj = projectGrade({
      currentScore: course.currentScore,
      assignments: rows.map((r) => ({
        pointsPossible: r.pointsPossible,
        score: r.score,
        excused: r.excused,
        missing: r.missingFlag || (!r.submittedAt && !!r.dueAt && r.dueAt.getTime() < now && r.score == null),
        pending: !!r.submittedAt && r.score == null,
        upcoming: !!r.dueAt && r.dueAt.getTime() >= now && !r.submittedAt,
      })),
    });
    const insight = await explainGrade({
      className: course.courseCode ?? course.name,
      current: proj.now,
      likely: proj.likely,
      ifCaughtUp: proj.ifCaughtUp,
      graded: [
        ...rows.filter((r) => r.score != null && r.pointsPossible).map((r) => ({ name: r.name, score: r.score!, possible: r.pointsPossible!, rubric: rubric.get(r.canvasId) ?? null })),
        // Rubric-only work (no points) still says a lot about how it's going.
        ...rows.filter((r) => r.score == null && rubric.has(r.canvasId)).map((r) => ({ name: r.name, score: 0, possible: 0, rubric: rubric.get(r.canvasId)! })),
      ],
      missing: rows.filter((r) => r.score == null && !r.excused && (r.missingFlag || (!r.submittedAt && r.dueAt && r.dueAt.getTime() < now))).map((r) => ({ name: r.name, possible: r.pointsPossible ?? 0 })),
      upcoming: rows.filter((r) => r.dueAt && r.dueAt.getTime() >= now && !r.submittedAt).sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime()).map((r) => ({ name: r.name, possible: r.pointsPossible ?? 0, due: r.dueAt!.toISOString().slice(0, 10) })),
      outcomes,
      pending: rows.filter((r) => r.submittedAt && r.score == null && !r.excused).map((r) => r.name),
    });
    // Outcome mastery as a plain percent, for the card (no AI needed).
    const outcomePct = outcomes.length ? Math.round((outcomes.reduce((n, o) => n + (o.possible ? o.score / o.possible : 0), 0) / outcomes.length) * 1000) / 10 : null;
    if (await adminTablesReady()) {
      const day = new Date().toISOString().slice(0, 10);
      await prisma.aiUsage.upsert({ where: { userId_day: { userId: user.id, day } }, create: { userId: user.id, day, requests: 1, tokensIn: 0, tokensOut: 0 }, update: { requests: { increment: 1 } } }).catch(() => {});
    }
    return NextResponse.json({ ...insight, projection: proj, outcomes: { count: outcomes.length, mastered: outcomes.filter((o) => o.mastery != null && o.score >= o.mastery).length, pct: outcomePct }, rubricCount: rubric.size });
  } catch (err) {
    return handleApiError(err);
  }
}
