import { friendlyCourseName } from "@/lib/course-name";
import { isDone } from "./store";
import type { Theme } from "./theme";
import type { Assignment, Course } from "./types";
import type { IconName } from "../components/icon";

export { isDone };

export function className(c: Pick<Course, "courseCode" | "name"> | null | undefined): string {
  if (!c) return "Personal";
  return friendlyCourseName(c.courseCode, c.name);
}

export function isLate(a: Assignment): boolean {
  return (a.status === "missing" || a.status === "overdue") && !isDone(a);
}

export function isSubmitted(a: Assignment): boolean {
  return !!a.submittedAt || a.submissionStatus === "submitted" || a.submissionStatus === "graded" || a.submissionStatus === "pending_review";
}

/** The one status worth showing on a row, or null when there's nothing to say. */
export function statusOf(a: Assignment, t: Theme): { label: string; color: string; symbol?: IconName } | null {
  if (a.status === "excused") return { label: "Excused", color: t.secondary };
  if (a.score != null && a.pointsPossible) return { label: `${trim(a.score)}/${trim(a.pointsPossible)}`, color: gradeColor(a.score / a.pointsPossible, t), symbol: "checkmark.seal.fill" };
  if (a.status === "missing" && !isDone(a)) return { label: "Missing", color: t.red, symbol: "exclamationmark.circle.fill" };
  if (a.status === "overdue" && !isDone(a)) return { label: "Late", color: t.red };
  if (isSubmitted(a)) return { label: "Turned in", color: t.green, symbol: "checkmark" };
  if (isDone(a)) return { label: "Done", color: t.green, symbol: "checkmark" };
  return null;
}

export function gradeColor(ratio: number, t: Theme): string {
  if (ratio >= 0.9) return t.green;
  if (ratio >= 0.75) return t.accent;
  if (ratio >= 0.6) return t.gold;
  return t.red;
}

export function trim(n: number): string {
  return String(Math.round(n * 100) / 100);
}

const KIND: Record<string, string> = {
  online_upload: "File upload",
  online_text_entry: "Text entry",
  online_url: "Website link",
  online_quiz: "Quiz",
  discussion_topic: "Discussion",
  media_recording: "Recording",
  on_paper: "On paper",
  external_tool: "External tool",
  none: "Nothing to turn in",
};

export function submissionKind(types: string[]): string | null {
  for (const k of types) if (KIND[k]) return KIND[k];
  return null;
}
