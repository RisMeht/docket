import { describe, expect, it } from "vitest";
import { classPercent, gpaPoints, neededOnFinal, runningPercents, type GradeGroup } from "./grades";

const groups: GradeGroup[] = [
  { id: "a", name: "Homework", weight: 40, items: [{ id: "1", points: 100, score: 90 }] },
  { id: "b", name: "Tests", weight: 60, items: [{ id: "2", points: 100, score: 80 }] },
];

describe("neededOnFinal", () => {
  it("solves for the score that lands on the target (weighted)", () => {
    const need = neededOnFinal(groups, true, 85, "b", 100)!;
    const check = classPercent(groups.map((g) => (g.id === "b" ? { ...g, items: [...g.items, { id: "f", points: 100, score: need }] } : g)), true)!;
    expect(check).toBeCloseTo(85, 5);
  });
  it("solves for unweighted classes", () => {
    const flat: GradeGroup[] = [{ id: "a", name: "All", weight: null, items: [{ id: "1", points: 100, score: 80 }] }];
    expect(neededOnFinal(flat, false, 90, null, 100)).toBeCloseTo(100, 5);
  });
  it("reports unreachable and already-safe targets by range", () => {
    expect(neededOnFinal(groups, true, 100, "b", 100)!).toBeGreaterThan(100);
    expect(neededOnFinal(groups, true, 50, "b", 100)!).toBeLessThan(0);
    expect(neededOnFinal(groups, true, 90, "b", 0)).toBeNull();
  });
});

describe("gpa and trend", () => {
  it("maps percents to a 4.0 scale", () => {
    expect(gpaPoints(95)).toBe(4);
    expect(gpaPoints(85)).toBe(3);
    expect(gpaPoints(40)).toBe(0);
  });
  it("accumulates a running percent in date order", () => {
    const r = runningPercents([
      { at: "2026-02-02", score: 5, possible: 10 },
      { at: "2026-01-01", score: 10, possible: 10 },
    ]);
    expect(r.map((x) => Math.round(x.pct))).toEqual([100, 75]);
  });
});
