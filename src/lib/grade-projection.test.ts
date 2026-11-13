import { describe, expect, it } from "vitest";
import { projectGrade } from "./grade-projection";

const a = (p: Partial<Parameters<typeof projectGrade>[0]["assignments"][number]>) => ({ pointsPossible: 10, score: null, excused: false, missing: false, pending: false, upcoming: false, ...p });

describe("projectGrade", () => {
  it("uses the student's own average for work still to come", () => {
    const r = projectGrade({ currentScore: null, assignments: [a({ score: 9 }), a({ score: 8 }), a({ upcoming: true })] });
    expect(r.now).toBe(85);
    expect(r.average).toBe(85);
    expect(r.likely).toBe(85);
    expect(r.upcomingCount).toBe(1);
  });

  it("shows what missing work does at zero, and when caught up", () => {
    const r = projectGrade({ currentScore: 90, assignments: [a({ score: 9 }), a({ missing: true })] });
    expect(r.missingCount).toBe(1);
    expect(r.ifMissingStays).toBe(45);
    expect(r.ifCaughtUp).toBe(90);
    expect(r.likely).toBe(45);
  });

  it("ignores excused and zero-point work, and has low confidence with little data", () => {
    const r = projectGrade({ currentScore: null, assignments: [a({ score: 10 }), a({ excused: true, missing: true }), a({ pointsPossible: 0, missing: true })] });
    expect(r.missingCount).toBe(0);
    expect(r.now).toBe(100);
    expect(r.confidence).toBe("low");
  });

  it("counts rubric-only scores toward the average", () => {
    const r = projectGrade({ currentScore: null, assignments: [a({ score: 10 }), a({ pointsPossible: null, rubricPct: 0.5 })] });
    expect(r.average).toBe(75);
  });

  it("falls back to Canvas's current score when nothing is scored locally", () => {
    const r = projectGrade({ currentScore: 88.2, assignments: [a({ upcoming: true })] });
    expect(r.now).toBe(88.2);
    expect(r.likely).toBe(88.2);
  });
});
