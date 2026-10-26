import { expect, it } from "vitest";
import { assignmentInsights } from "./assignment-insights";

it("includes overdue work in missing and unfinished counts", () => {
  const result = assignmentInsights([{status:"missing"},{status:"overdue"},{status:"upcoming"},{status:"no_due_date"},{status:"completed"},{status:"excused"}]);
  expect(result.missingCount).toBe(2);
  expect(result.unfinishedCount).toBe(4);
  expect(result.completionRate).toBe(1 / 6);
});
it("keeps completion within 100% when completed work has no due date", () => {
  expect(assignmentInsights([{status:"completed"},{status:"completed"}]).completionRate).toBe(1);
});
it("keeps an empty account at zero", () => {
  expect(assignmentInsights([])).toEqual({statusCounts:{},totalAssignments:0,completionRate:0,missingCount:0,unfinishedCount:0});
});
