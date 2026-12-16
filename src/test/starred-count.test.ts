import { describe, expect, it } from "vitest";
import { countOpenStarred, isOpenStarredAssignment, isOpenStarredTask } from "@/lib/counts";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

// Only the fields the starred rule reads; the rest of the DTO doesn't matter here.
const a = (over: Partial<AssignmentDTO>) => ({ id: "a", starred: true, status: "upcoming", hidden: false, ...over }) as AssignmentDTO;
const t = (over: Partial<TaskDTO>) => ({ id: "t", starred: true, completed: false, ...over }) as TaskDTO;

describe("starred count (one set for Today, More and the Starred page)", () => {
  it("counts starred work that's still to do", () => {
    expect(isOpenStarredAssignment(a({}))).toBe(true);
    expect(isOpenStarredTask(t({}))).toBe(true);
  });

  it("drops done, excused, hidden and unstarred work", () => {
    expect(isOpenStarredAssignment(a({ status: "completed" }))).toBe(false);
    expect(isOpenStarredAssignment(a({ status: "excused" }))).toBe(false);
    expect(isOpenStarredAssignment(a({ hidden: true }))).toBe(false);
    expect(isOpenStarredAssignment(a({ starred: false }))).toBe(false);
    expect(isOpenStarredTask(t({ completed: true }))).toBe(false);
    expect(isOpenStarredTask(t({ starred: false }))).toBe(false);
  });

  it("adds assignments and tasks", () => {
    expect(countOpenStarred([a({ id: "1" }), a({ id: "2", status: "completed" }), a({ id: "3", status: "missing" })], [t({}), t({ id: "t2", completed: true })])).toBe(3);
  });
});
