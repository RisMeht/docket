import type { AssignmentStatus } from "./status";

/** The summary and chart use the same population, including undated work. */
export function assignmentInsights(assignments: readonly { status: AssignmentStatus }[]) {
  const statusCounts: Record<string, number> = {};
  for (const assignment of assignments) statusCounts[assignment.status] = (statusCounts[assignment.status] ?? 0) + 1;
  const totalAssignments = assignments.length;
  const completed = statusCounts.completed ?? 0;
  return {
    statusCounts, totalAssignments,
    completionRate: totalAssignments ? completed / totalAssignments : 0,
    missingCount: (statusCounts.missing ?? 0) + (statusCounts.overdue ?? 0),
    unfinishedCount: totalAssignments - completed - (statusCounts.excused ?? 0),
  };
}
