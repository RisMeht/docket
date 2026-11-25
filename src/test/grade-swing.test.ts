import { describe, expect, it } from "vitest";
import { itemSwing, type GradeGroup } from "@/lib/grades";

const groups: GradeGroup[] = [
  { id: "tests", name: "Tests", weight: 60, items: [{ id: "t1", points: 100, score: 80 }, { id: "t2", points: 100, score: null }] },
  { id: "hw", name: "Homework", weight: 40, items: [{ id: "h1", points: 10, score: 10 }, { id: "h2", points: 10, score: null }] },
];

describe("itemSwing", () => {
  it("weighs a test more than homework in a weighted class", () => {
    const test = itemSwing(groups, true, "t2")!;
    const hw = itemSwing(groups, true, "h2")!;
    expect(test).toBeCloseTo(30, 5); // 60% of the grade, split over two tests
    expect(hw).toBeCloseTo(20, 5);
    expect(test).toBeGreaterThan(hw);
  });
  it("uses points in an unweighted class", () => {
    expect(itemSwing(groups, false, "h2")!).toBeLessThan(itemSwing(groups, false, "t2")!);
  });
  it("ignores excused and unknown items", () => {
    expect(itemSwing([{ id: "g", name: "g", weight: null, items: [{ id: "x", points: 10, score: null, excused: true }] }], false, "x")).toBeNull();
    expect(itemSwing(groups, true, "nope")).toBeNull();
  });
});
