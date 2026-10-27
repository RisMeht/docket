import { describe, expect, it } from "vitest";
import { filterTodayGroups, matchesTodayClass } from "./today-filter";

const groups = [
  { key: "today", title: "Today", assignments: [{ id: "bio", courseId: "biology" }], tasks: [{ id: "read", courseId: "english" }, { id: "walk", courseId: null }] },
  { key: "later", title: "Later", assignments: [{ id: "essay", courseId: "english" }], tasks: [] },
];

describe("Today class filter", () => {
  it("keeps all work and group metadata in the unfiltered view", () => {
    expect(filterTodayGroups(groups, "all")).toEqual(groups);
  });
  it("includes class-linked tasks and assignments, omitting empty date groups", () => {
    const result = filterTodayGroups(groups, "biology");
    expect(result).toEqual([{ ...groups[0], tasks: [] }]);
    expect(filterTodayGroups(groups, "english").map(group => group.key)).toEqual(["today", "later"]);
  });
  it("isolates personal tasks without dropping them from All", () => {
    expect(filterTodayGroups(groups, "personal")).toEqual([{ ...groups[0], assignments: [], tasks: [{ id: "walk", courseId: null }] }]);
    expect(matchesTodayClass({ courseId: null }, "all")).toBe(true);
    expect(matchesTodayClass({ courseId: "english" }, "personal")).toBe(false);
  });
  it("never mutates the source used for global counts and reminders", () => {
    const before = JSON.stringify(groups);
    expect(filterTodayGroups(groups, "deleted-class")).toEqual([]);
    filterTodayGroups(groups, "english");
    expect(JSON.stringify(groups)).toBe(before);
  });
});
