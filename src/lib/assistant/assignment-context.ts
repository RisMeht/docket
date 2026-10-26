import { DateTime } from "luxon";
import { classifyAssignment, type ClassifiableAssignment } from "@/lib/status";
import { countMissing, isMissingLike } from "@/lib/counts";

type ContextAssignment = Omit<ClassifiableAssignment, "submissionTypes"> & {
  submissionTypes: string | string[];
  hidden: boolean;
};

/** Use the planner's statuses and count, rather than asking the model to
 * infer missing work from dates or a truncated list of assignments. */
export function assistantAssignmentContext<T extends ContextAssignment>(assignments: readonly T[], timezone: string, now = new Date()) {
  const visible = assignments.filter((a) => !a.hidden).map((a) => {
    const submissionTypes = typeof a.submissionTypes === "string" ? JSON.parse(a.submissionTypes) as string[] : a.submissionTypes;
    return { ...a, submissionTypes, status: classifyAssignment({ ...a, submissionTypes }, timezone, now) };
  });
  const horizon = DateTime.fromJSDate(now).setZone(timezone).plus({ days: 14 }).endOf("day").toMillis();
  const rows = visible.filter((a) => isMissingLike(a) || a.status === "due_today" || (
    a.status === "upcoming" && a.dueAt && a.dueAt.getTime() >= now.getTime() && a.dueAt.getTime() <= horizon
  )).sort((a, b) => Number(isMissingLike(b)) - Number(isMissingLike(a)) || (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity));
  return { missingCount: countMissing(visible), rows: rows.slice(0, 40) };
}

/** "Missing" means the same combined missing/overdue list as Today. */
export function matchesAssistantStatus(assignment: { status: ReturnType<typeof classifyAssignment> }, requested: string) {
  return requested === "missing" ? isMissingLike(assignment) : requested === "all" ? assignment.status !== "excused" : assignment.status === requested;
}
