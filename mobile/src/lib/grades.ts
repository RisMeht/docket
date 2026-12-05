import type { Theme } from "./theme";
import type { Assignment, Course } from "./types";

/** "A-" or "91%", whichever Canvas gives (letter first, like the web). */
export function gradeText(c: Course): string | null {
  if (c.currentGrade && c.currentScore != null) return `${c.currentGrade} · ${Math.round(c.currentScore)}%`;
  return c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : null);
}

/** Calm colour for a score: green when strong, gold when slipping, red when low. */
export function scoreColor(score: number | null | undefined, t: Theme): string {
  if (score == null) return t.secondary;
  if (score >= 90) return t.green;
  if (score >= 75) return t.label;
  if (score >= 65) return t.gold;
  return t.red;
}

export function percent(a: Assignment): number | null {
  return a.score != null && a.pointsPossible ? (a.score / a.pointsPossible) * 100 : null;
}

export function gradeShort(c: Course): string | null {
  return c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : null);
}
