import { describe, expect, it } from "vitest";
import { estimateGrade } from "@/lib/grade-estimate";

describe("grade estimate", () => {
  it("uses learning outcomes first: all mastered is an A, whatever else is missing", () => {
    const e = estimateGrade([{ title: "Close reading", score: 4, possible: 4, mastery: 3 }, { title: "Structure", score: 4, possible: 4, mastery: 3 }], [{ name: "HW", points: 0, possible: 10 }], null)!;
    expect(e).toMatchObject({ basis: "outcomes", letter: "A", pct: 100, count: 2, agrees: null });
  });
  it("falls back to rubric scores", () => {
    const e = estimateGrade([], [{ name: "Essay", points: 18, possible: 20 }, { name: "Lab", points: 40, possible: 50 }], 80)!;
    expect(e.basis).toBe("rubrics");
    expect(e.pct).toBe(85);
    expect(e.agrees).toBe(true);
  });
  it("gives nothing without evidence, and flags an estimate far from Canvas", () => {
    expect(estimateGrade([], [], 90)).toBeNull();
    expect(estimateGrade([{ title: "x", score: 2, possible: 4, mastery: 3 }], [], 95)!.agrees).toBe(false);
  });
});
