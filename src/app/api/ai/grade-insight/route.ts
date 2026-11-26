import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { explainEstimate, isAiConfigured } from "@/lib/ai";
import { estimateGrade, type Rubric } from "@/lib/grade-estimate";
import { adminTablesReady } from "@/lib/admin-tables";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasCourseSubmissions, fetchCanvasOutcomeRollups } from "@/lib/canvas/client";

const bodySchema = z.object({ courseId: z.string().min(1).max(40), quick: z.boolean().optional() });

export const maxDuration = 30;

/** Saved estimates, one SiteFlag row per student, so Grades can show them
 * without new Canvas or AI calls. */
const cacheKey = (userId: string) => `gradeest:${userId}`;
type Saved = { pct: number; letter: string; basis: "outcomes" | "rubrics"; count: number; agrees: boolean | null; summary: string; strengths: string[]; focus: string; at: string };
async function readCache(userId: string): Promise<Record<string, Saved>> {
  const row = await prisma.siteFlag.findUnique({ where: { key: cacheKey(userId) } }).catch(() => null);
  try { return row ? (JSON.parse(row.value) as Record<string, Saved>) : {}; } catch { return {}; }
}

/** Every saved estimate for the signed-in student. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ estimates: await readCache(user.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * A class's grade estimate. The number comes only from learning-outcome
 * scores (standards-based classes) or rubric scores (lib/grade-estimate);
 * the AI only explains it, from the same evidence. `quick` skips the AI
 * (plain reasons), for the Grades page. No evidence, no estimate.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { courseId, quick } = bodySchema.parse(await request.json());
    const course = await prisma.course.findUnique({ where: { id: courseId }, select: { userId: true, name: true, courseCode: true, currentScore: true, canvasId: true } });
    if (!course || course.userId !== user.id) return jsonError("Not found", 404);
    const rows = await prisma.assignment.findMany({ where: { userId: user.id, courseId, deletedAt: null }, select: { canvasId: true, name: true, pointsPossible: true } });
    const byId = new Map(rows.map((r) => [r.canvasId, r]));
    const rubrics: Rubric[] = [];
    let outcomes: Awaited<ReturnType<typeof fetchCanvasOutcomeRollups>> = [];
    try {
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (connection?.encryptedToken && connection.connectionSource !== "extension") {
        const token = await getFreshCanvasToken(connection);
        const [subs, rolled] = await Promise.all([
          fetchCanvasCourseSubmissions(connection.baseUrl, token, Number(course.canvasId), { history: false }),
          fetchCanvasOutcomeRollups(connection.baseUrl, token, Number(course.canvasId)).catch(() => []),
        ]);
        outcomes = rolled;
        for (const sub of subs) {
          const rated = Object.values((sub.rubric_assessment ?? {}) as Record<string, { points?: number | null }>).filter((r) => typeof r?.points === "number");
          const a = byId.get(String(sub.assignment_id));
          if (!rated.length || !a?.pointsPossible) continue;
          rubrics.push({ name: a.name, points: rated.reduce((n, r) => n + (r.points ?? 0), 0), possible: a.pointsPossible });
        }
      }
    } catch {
      // Canvas unreachable: no evidence, no estimate.
    }
    const e = estimateGrade(outcomes, rubrics, course.currentScore);
    if (!e) return NextResponse.json({ estimate: null, basis: null });
    const evidence = e.basis === "outcomes"
      ? outcomes.map((o) => `- ${o.title.slice(0, 100)}: ${o.score}${o.possible ? `/${o.possible}` : ""}${o.mastery != null ? ` (mastery at ${o.mastery})` : ""}`)
      : rubrics.map((r) => `- ${r.name}: ${r.points}/${r.possible} on the rubric`);
    const plain = {
      summary: `Based on ${e.count} ${e.basis === "outcomes" ? "learning outcome" : "rubric"} score${e.count === 1 ? "" : "s"} in Canvas. ${e.weakest.length ? `Lowest: ${e.weakest.join(", ")}.` : "Everything scored is at or above mastery."}`,
      strengths: e.best,
      focus: e.weakest[0] ? `Work on ${e.weakest[0]}.` : "",
    };
    let reasons = plain;
    if (!quick && isAiConfigured()) {
      const blocked = await aiAllowed(user, "small");
      if (!blocked) {
        reasons = await explainEstimate({ className: course.courseCode ?? course.name, letter: e.letter, pct: e.pct, basis: e.basis, evidence }).catch(() => plain);
        if (await adminTablesReady()) {
          const day = new Date().toISOString().slice(0, 10);
          await prisma.aiUsage.upsert({ where: { userId_day: { userId: user.id, day } }, create: { userId: user.id, day, requests: 1, tokensIn: 0, tokensOut: 0 }, update: { requests: { increment: 1 } } }).catch(() => {});
        }
      }
    }
    const saved: Saved = { pct: e.pct, letter: e.letter, basis: e.basis, count: e.count, agrees: e.agrees, ...reasons, at: new Date().toISOString() };
    const cache = { ...(await readCache(user.id)), [courseId]: saved };
    await prisma.siteFlag.upsert({ where: { key: cacheKey(user.id) }, create: { key: cacheKey(user.id), value: JSON.stringify(cache) }, update: { value: JSON.stringify(cache) } }).catch(() => {});
    return NextResponse.json({ ...saved, estimate: e.pct });
  } catch (err) {
    return handleApiError(err);
  }
}
