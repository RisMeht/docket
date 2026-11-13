import { DateTime } from "luxon";

export type AssignmentStatus =
  | "completed"
  | "excused"
  | "missing"
  | "overdue"
  | "due_today"
  | "upcoming"
  | "no_due_date";

/**
 * The subset of Assignment fields the classifier needs. Kept narrow so it's
 * trivial to unit test without constructing a full Prisma row.
 */
export interface ClassifiableAssignment {
  dueAt: Date | null;
  /**
   * Plain array, not JSON-encoded. Callers holding a raw Prisma row (where
   * this is stored as a JSON string) must `JSON.parse` it first — this
   * keeps the classifier itself usable identically on the server (DB rows)
   * and in the browser (already-parsed API responses).
   */
  submissionTypes: string[];
  submissionStatus: string | null;
  /** A grade alone does not prove that a file/link was turned in. */
  submittedAt?: Date | string | null;
  excused: boolean;
  missingFlag: boolean;
  completedOverride: boolean | null;
}

/**
 * Submission types that mean "there is nothing a student can hand in" —
 * Canvas will never consider these missing, and neither should Docket, no
 * matter how far in the past the due date is.
 */
export const NON_SUBMITTABLE_TYPES = new Set(["none", "not_graded"]);

/** How far back nothing-to-submit work turns overdue when left unchecked. */
export const NO_SUBMISSION_GRACE_DAYS = 14;

export function hasSubmittableType(types: string[]): boolean {
  if (!Array.isArray(types) || types.length === 0) return false;
  return types.some((t) => !NON_SUBMITTABLE_TYPES.has(t));
}

export const SUBMITTED_STATES = new Set(["submitted", "graded", "pending_review"]);

/** Submission types that don't happen *on Canvas* at all — "on_paper" is
 * handed in physically, in class, so there's nothing for the student to
 * upload or turn in through the site. Distinct from NON_SUBMITTABLE_TYPES
 * above (which is about missing/overdue classification): an on_paper
 * assignment is still a real, submittable assignment, it's just not a
 * Canvas submission. */
const NON_CANVAS_SUBMISSION_TYPES = new Set([...NON_SUBMITTABLE_TYPES, "on_paper"]);

/** Capability is independent of grading and Docket's personal done checkbox. */
export function acceptsCanvasSubmission(types: string[]): boolean {
  return Array.isArray(types) && types.some((t) => !NON_CANVAS_SUBMISSION_TYPES.has(t));
}

/** Canvas can grade work without receiving a submission (including a zero).
 * Only an actual submission timestamp or submitted/review state proves turn-in. */
export function hasCanvasSubmission(assignment: Pick<ClassifiableAssignment, "submissionStatus" | "submittedAt">): boolean {
  return Boolean(assignment.submittedAt) || assignment.submissionStatus === "submitted" || assignment.submissionStatus === "pending_review";
}

/** Due dates affect lateness; only lock/unlock dates close a submission window. */
export function canvasSubmissionWindow(assignment: { lockAt?: Date | string | null; unlockAt?: Date | string | null }, now = new Date()): "open" | "locked" | "not_open" {
  const at = (value: Date | string | null | undefined) => value ? new Date(value).getTime() : NaN;
  if (at(assignment.lockAt) <= now.getTime()) return "locked";
  if (at(assignment.unlockAt) > now.getTime()) return "not_open";
  return "open";
}

/** True when an assignment genuinely needs a real Canvas submission to be
 * complete, and doesn't have one yet — the case where Docket's own "mark
 * done" checkbox can't reflect Canvas reality. */
export function needsCanvasSubmission(assignment: ClassifiableAssignment): boolean {
  if (assignment.excused || assignment.completedOverride === true) return false;
  if (hasCanvasSubmission(assignment)) return false;
  return acceptsCanvasSubmission(assignment.submissionTypes);
}

/**
 * Classifies an assignment into exactly one status, using the *student's*
 * local timezone so "due today" / "overdue" match what they'd see on a
 * calendar, not the server's UTC clock.
 *
 * Priority (first match wins), chosen deliberately so a passed due date
 * alone never implies "overdue":
 *   1. completedOverride === true  — user manually marked it done; wins outright
 *   2. excused                     — teacher explicitly excused it
 *   3. completed                   — Canvas shows it submitted/graded
 *   4. missing                     — Canvas's own `missing` computation
 *                                    (already accounts for submission type,
 *                                    lock state, and grading policy)
 *   5. overdue                     — our conservative fallback: past due,
 *                                    genuinely submittable, still not
 *                                    submitted, and Canvas hasn't already
 *                                    called it missing
 *   6. due_today                   — due later today (or earlier today with
 *                                    nothing to submit)
 *   7. upcoming                    — also covers nothing-to-submit work that
 *                                    went past due more than 14 days ago
 *                                    (recent ones are overdue until you mark
 *                                    them done)
 *   8. no_due_date                 — never "overdue", no matter how old
 */
export function classifyAssignment(
  assignment: ClassifiableAssignment,
  userTimezone: string,
  now: Date = new Date()
): AssignmentStatus {
  if (assignment.completedOverride === true) return "completed";
  if (assignment.excused) return "excused";
  if (assignment.completedOverride === null && SUBMITTED_STATES.has(assignment.submissionStatus ?? "")) {
    return "completed";
  }

  if (!assignment.dueAt) return "no_due_date";

  const nowZ = DateTime.fromJSDate(now).setZone(userTimezone);
  const dueZ = DateTime.fromJSDate(assignment.dueAt, { zone: "utc" }).setZone(userTimezone);
  const isToday = dueZ.hasSame(nowZ, "day");
  // The due time itself is the cutoff: something due at 9am is late at
  // 9:01, not at midnight.
  const isPast = dueZ < nowZ;

  if (isPast) {
    if (assignment.missingFlag) return "missing";
    if (hasSubmittableType(assignment.submissionTypes)) return "overdue";
    // Nothing to hand in on Canvas (a reading, a test, on-paper work): stays
    // on today's list until the day ends, then counts as overdue until you
    // mark it done yourself, since Canvas can't know you did it (Rishaan,
    // Nov 12). Only recent ones, so connecting Canvas mid-semester doesn't
    // bury you under months of old readings.
    if (isToday) return "due_today";
    if (nowZ.startOf("day").diff(dueZ.startOf("day"), "days").days <= NO_SUBMISSION_GRACE_DAYS) return "overdue";
    return "upcoming";
  }

  if (isToday) return "due_today";
  return "upcoming";
}

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  completed: "Completed",
  excused: "Excused",
  missing: "Missing",
  overdue: "Overdue",
  due_today: "Due Today",
  upcoming: "Upcoming",
  no_due_date: "No Due Date",
};
