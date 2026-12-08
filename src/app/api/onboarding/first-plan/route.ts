import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DateTime } from "luxon";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { aiAllowed } from "@/lib/ai-limit";
import { isAiConfigured, writeFirstPlan } from "@/lib/ai";
import { GOALS, STUDY_TIMES, acceptAiPlan, buildFirstPlan } from "@/lib/first-plan";
import { setDayPlan } from "@/lib/plan-items";
import { friendlyCourseName } from "@/lib/course-name";

export const maxDuration = 20;

const body = z.object({
  study: z.enum(STUDY_TIMES.map((s) => s.id) as [string, ...string[]]).nullable().optional(),
  goal: z.enum(GOALS.map((g) => g.id) as [string, ...string[]]).nullable().optional(),
});

function parse(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Onboarding's "Building your planner" finale: saves the two answers
 * (under `onboarding` in the settings JSON), picks tonight's work from the
 * real assignments (lib/first-plan), puts it on today's plan so Up next and
 * Today's plan follow it, and lets the AI reword it when it's available.
 * The plan never waits on the AI: it falls back to the plain sentence.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { study = null, goal = null } = body.parse(await request.json().catch(() => ({})));
    const now = new Date();
    const timezone = user.timezone || "America/New_York";
    const rows = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, dueAt: { gte: now, lte: new Date(now.getTime() + 14 * 86_400_000) }, OR: [{ completedOverride: null }, { completedOverride: false }], excused: false, course: { isActive: true, archived: false } },
      select: { id: true, name: true, dueAt: true, pointsPossible: true, submissionStatus: true, course: { select: { name: true, courseCode: true } } },
      orderBy: { dueAt: "asc" },
      take: 60,
    });
    const items = rows
      .filter((r) => !["submitted", "graded", "pending_review"].includes(r.submissionStatus ?? ""))
      .map((r) => ({ id: r.id, title: r.name, course: friendlyCourseName(r.course.courseCode, r.course.name), due: r.dueAt!.getTime(), points: r.pointsPossible }));
    const plan = buildFirstPlan(items, { now, timezone, study: study as never, goal: goal as never });

    const prefs = parse(user.workspaceEmoji);
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: JSON.stringify({ ...prefs, onboarding: { study, goal, at: now.toISOString() } }) } });
    if (plan.picks.length) await setDayPlan(user.id, plan.day, plan.picks.map((p) => ({ kind: "assignment" as const, id: p.id }))).catch(() => {});

    let text = plan.text;
    let ai = false;
    if (plan.picks.length && isAiConfigured() && !(await aiAllowed(user, "small"))) {
      try {
        const reply = await writeFirstPlan({
          name: user.name?.split(/\s+/)[0] ?? null,
          when: plan.when,
          goal: goal ? GOALS.find((g) => g.id === goal)?.label ?? null : null,
          plan: plan.text,
          picks: plan.picks.map((p) => ({ title: p.title, course: p.course, minutes: p.minutes, due: DateTime.fromMillis(p.due!).setZone(timezone).toFormat("ccc h:mm a") })),
        });
        const ok = acceptAiPlan(reply, plan);
        if (ok) { text = ok; ai = true; }
      } catch { /* the plain plan is just as true */ }
    }
    return NextResponse.json({ text, ai, when: plan.when, day: plan.day, minutes: plan.minutes, picks: plan.picks.map((p) => ({ id: p.id, title: p.title, course: p.course, minutes: p.minutes, due: new Date(p.due!).toISOString() })) });
  } catch (err) {
    return handleApiError(err);
  }
}
