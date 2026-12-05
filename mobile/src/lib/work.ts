import { DateTime } from "luxon";
// Shared with the website, so the phone suggests the same next thing.
import { rankNext, type NextCandidate, type NextPick } from "@/lib/whats-next";
import { friendlyCourseName } from "@/lib/course-name";
import { isDone } from "./store";
import { dayDiff } from "./dates";
import type { Theme } from "./theme";
import type { Assignment, Course, Task } from "./types";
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

/** What's next: the website's ranking (src/lib/whats-next.ts), fed the phone's data. */
export function whatsNext(assignments: Assignment[], tasks: Task[], courses: Course[], tz: string): NextPick[] {
  const cands: NextCandidate[] = [];
  for (const a of assignments) {
    if (a.hidden || isDone(a) || a.submittedAt) continue;
    cands.push({
      kind: "assignment",
      id: a.id,
      title: a.name,
      course: className(a.course),
      color: a.course?.color ?? null,
      due: a.dueAt ? new Date(a.dueAt).getTime() : null,
      how: submissionKind(a.submissionTypes),
      turnIn: a.submissionTypes.some((k) => k.startsWith("online_")),
      starred: !!a.starred,
      priority: a.priority,
      estimate: null,
      missing: isLate(a),
      planned: null,
    });
  }
  for (const k of tasks) {
    if (k.completed) continue;
    const c = k.courseId ? courses.find((x) => x.id === k.courseId) : undefined;
    cands.push({
      kind: "task",
      id: k.id,
      title: k.title,
      course: c ? className(c) : null,
      color: c?.color ?? null,
      due: k.dueAt ? new Date(k.dueAt).getTime() : null,
      how: "Your task",
      turnIn: false,
      starred: !!k.starred,
      priority: k.priority,
      estimate: k.estimateMinutes ?? null,
      missing: !!k.dueAt && dayDiff(k.dueAt) < 0,
      planned: null,
    });
  }
  return rankNext(cands, DateTime.now().setZone(tz || "local"));
}

export type { NextPick };
