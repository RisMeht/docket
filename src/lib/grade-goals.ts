import { z } from "zod";

/*
 * Grade goals: the percent a student is aiming for in each class, kept
 * under "goals" in the account's settings JSON (User.workspaceEmoji, next
 * to "look"), so they follow the student to any browser with no migration.
 */

export const goalValue = z.number().min(50).max(100);
export const gradeGoalsSchema = z.record(z.string().min(1).max(40), goalValue);
export type GradeGoals = z.infer<typeof gradeGoalsSchema>;

/** One change: set a class's goal, or clear it with null. */
export const goalChangeSchema = z.object({ courseId: z.string().min(1).max(40), goal: goalValue.nullable() }).strict();

function settings(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function goalsFromJson(raw: string | null | undefined): GradeGoals {
  const parsed = gradeGoalsSchema.safeParse(settings(raw).goals);
  return parsed.success ? parsed.data : {};
}

/** The settings JSON with one class's goal changed, every other key kept. */
export function withGoal(raw: string | null | undefined, courseId: string, goal: number | null): string {
  const v = settings(raw);
  const goals = { ...goalsFromJson(raw) };
  if (goal == null) delete goals[courseId];
  else goals[courseId] = Math.round(goal * 10) / 10;
  return JSON.stringify({ ...v, goals });
}

/** How a class is doing against its goal. */
export function goalStatus(current: number | null | undefined, goal: number | null | undefined): { tone: "good" | "close" | "below"; text: string } | null {
  if (goal == null || current == null) return null;
  const gap = goal - current;
  if (gap <= 0) return { tone: "good", text: "On track" };
  if (gap <= 2) return { tone: "close", text: `${gap.toFixed(1)}% to go` };
  return { tone: "below", text: `${gap.toFixed(1)}% to go` };
}

export const GOAL_PRESETS: { pct: number; letter: string }[] = [
  { pct: 93, letter: "A" },
  { pct: 90, letter: "A-" },
  { pct: 87, letter: "B+" },
  { pct: 83, letter: "B" },
  { pct: 80, letter: "B-" },
];
