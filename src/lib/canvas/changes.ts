/** The kinds of Canvas change the sync records (batchId `chg:<kind>:<assignmentId>:<token>`). */
export type ChangeKind = "grade" | "regrade" | "new" | "due" | "excused" | "missing";
const KINDS = new Set<ChangeKind>(["grade", "regrade", "new", "due", "excused", "missing"]);

export function parseChange(batchId: string | null | undefined): { kind: ChangeKind; assignmentId: string } | null {
  const m = /^chg:([a-z]+):([^:]+):/.exec(batchId ?? "");
  if (!m || !KINDS.has(m[1] as ChangeKind)) return null;
  return { kind: m[1] as ChangeKind, assignmentId: m[2] };
}

export const CHANGE_LABEL: Record<ChangeKind, [string, string]> = {
  grade: ["grade posted", "grades posted"],
  regrade: ["grade changed", "grades changed"],
  new: ["new assignment", "new assignments"],
  due: ["due date moved", "due dates moved"],
  excused: ["excused", "excused"],
  missing: ["marked missing", "marked missing"],
};
