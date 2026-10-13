import { describe, expect, it } from "vitest";
import { classPercent, type GradeGroup } from "@/lib/grades";

const groups: GradeGroup[] = [
  { id: "hw", name: "Homework", weight: 40, items: [{ id: "a", points: 10, score: 8 }, { id: "b", points: 10, score: 10 }, { id: "c", points: 10, score: null }] },
  { id: "tests", name: "Tests", weight: 60, items: [{ id: "t1", points: 100, score: 70 }, { id: "t2", points: 100, score: null }] },
];

describe("classPercent", () => {
  it("weights categories", () => expect(classPercent(groups, true)).toBeCloseTo(0.4 * 90 + 0.6 * 70));
  it("unweighted is total over total", () => expect(classPercent(groups, false)).toBeCloseTo((18 + 70) / 120 * 100));
  it("what-if scores count", () => expect(classPercent(groups, true, { t2: 100 })).toBeCloseTo(0.4 * 90 + 0.6 * 85));
  it("skips excused work and renormalises weights", () => {
    const g: GradeGroup[] = [{ ...groups[0], items: [{ id: "a", points: 10, score: 5, excused: true }, { id: "b", points: 10, score: 10 }] }, { ...groups[1], items: [] }];
    expect(classPercent(g, true)).toBeCloseTo(100);
  });
  it("nothing graded is null", () => expect(classPercent([{ id: "x", name: "x", weight: 50, items: [{ id: "q", points: 5, score: null }] }], true)).toBeNull());
});
