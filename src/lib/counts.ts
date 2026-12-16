import { DateTime } from "luxon";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/*
 * One definition for every count and list in the app, so a badge can never
 * disagree with the list it describes.
 */

export const TODO_WINDOW_DAYS = 7;

export const isActiveAssignment = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";

/** Starred and still to do: the one starred set everywhere (Today's side
 * panel and chips, More's tile, the Starred page). Done starred work drops
 * out and stays in Done. */
export const isOpenStarredAssignment = (a: AssignmentDTO) => a.starred && isActiveAssignment(a) && !a.hidden;
export const isOpenStarredTask = (t: TaskDTO) => t.starred && !t.completed;
export const countOpenStarred = (assignments: AssignmentDTO[], tasks: TaskDTO[]) =>
  assignments.filter(isOpenStarredAssignment).length + tasks.filter(isOpenStarredTask).length;

/** Past-due work: Canvas-flagged missing plus past-due submittable work
 * Canvas didn't flag. The same set the Missing page lists. */
export const isMissingLike = (a: Pick<AssignmentDTO, "status">) => a.status === "missing" || a.status === "overdue";

/** Start of today and the (exclusive) end of the To-do window. */
export function todoWindow(tz: string, now = DateTime.now().setZone(tz)) {
  const start = now.startOf("day");
  return { start, end: start.plus({ days: TODO_WINDOW_DAYS }) };
}

function inRange(iso: string | null, tz: string, start: DateTime, end: DateTime) {
  if (!iso) return false;
  const d = DateTime.fromISO(iso, { zone: "utc" }).setZone(tz);
  return d >= start && d < end;
}

/** Assignments in the To-do day groups: active, not past-due, due from
 * today through the end of the window. */
export function todoAssignmentsInWindow(assignments: AssignmentDTO[], tz: string) {
  const { start, end } = todoWindow(tz);
  return assignments.filter((a) => isActiveAssignment(a) && !isMissingLike(a) && inRange(a.dueAt, tz, start, end));
}

export function todoTasksInWindow(tasks: TaskDTO[], tz: string) {
  const { start, end } = todoWindow(tz);
  return tasks.filter((t) => !t.completed && inRange(t.dueAt, tz, start, end));
}

export function countDueThisWeek(assignments: AssignmentDTO[], tasks: TaskDTO[], tz: string) {
  return todoAssignmentsInWindow(assignments, tz).length + todoTasksInWindow(tasks, tz).length;
}

export function countDueToday(assignments: AssignmentDTO[], tasks: TaskDTO[], tz: string) {
  const start = DateTime.now().setZone(tz).startOf("day");
  const end = start.plus({ days: 1 });
  return (
    assignments.filter((a) => isActiveAssignment(a) && !isMissingLike(a) && inRange(a.dueAt, tz, start, end)).length +
    tasks.filter((t) => !t.completed && inRange(t.dueAt, tz, start, end)).length
  );
}

/** Hidden missing items stay listed (grayed) but aren't counted. */
export function countMissing(assignments: readonly Pick<AssignmentDTO, "status" | "hidden">[]) {
  return assignments.filter((a) => isMissingLike(a) && !a.hidden).length;
}

/** Finished this week: anything due this week (Mon–Sun) that's done, plus
 * anything finished in the last 7 days — so early work, weekend work and
 * Canvas items with no completion timestamp all count, and a Monday
 * doesn't reset the number to zero. */
export function countDoneThisWeek(assignments: AssignmentDTO[], tasks: TaskDTO[], tz: string) {
  const now = DateTime.now().setZone(tz);
  const weekStart = now.startOf("week");
  const weekEnd = weekStart.plus({ weeks: 1 });
  const recent = now.minus({ days: 7 });
  const at = (iso: string | null) => (iso ? DateTime.fromISO(iso, { zone: "utc" }).setZone(tz) : null);
  const counts = (due: string | null, finished: string | null) => {
    const d = at(due);
    const f = at(finished);
    return Boolean((d && d >= weekStart && d < weekEnd) || (f && f >= recent));
  };
  return (
    assignments.filter((a) => a.status === "completed" && counts(a.dueAt, a.completedAt ?? a.submittedAt)).length +
    tasks.filter((t) => t.completed && counts(t.dueAt, t.completedAt)).length
  );
}

/** Your own tasks still open past their date (Today's Missing tab lists them
 * under the missing assignments, so the Missing count includes them). */
export function countOverdueTasks(tasks: readonly Pick<TaskDTO, "completed" | "dueAt">[], tz: string) {
  const start = DateTime.now().setZone(tz).startOf("day");
  return tasks.filter((t) => !t.completed && !!t.dueAt && DateTime.fromISO(t.dueAt).setZone(tz) < start).length;
}
