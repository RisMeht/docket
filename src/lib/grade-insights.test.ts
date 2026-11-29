import { describe, expect, it } from "vitest";
import { catchUpGain, classStanding, gradeInsights, letterEdges, letterFor, recentTrend, standingSource, type GradeInput } from "@/lib/grade-insights";

const item = (o: Partial<GradeInput> & { id: string }): GradeInput => ({ name: o.id, pointsPossible: 10, score: null, grade: null, excused: false, at: null, missing: false, ...o });

describe("classStanding", () => {
  it("uses Canvas when it has a score", () => {
    const s = classStanding({ currentScore: 91.234, currentGrade: "A-", items: [] });
    expect(s).toMatchObject({ kind: "percent", pct: 91.2, letter: "A-", source: "canvas" });
  });

  it("works out points when Canvas hides the total", () => {
    const s = classStanding({ currentScore: null, items: [item({ id: "a", score: 9 }), item({ id: "b", score: 8 }), item({ id: "c", score: null }), item({ id: "d", score: 0, excused: true })] });
    expect(s).toMatchObject({ kind: "percent", pct: 85, letter: "B", source: "points", count: 2 });
    expect(standingSource(s)).toContain("2 scored assignments");
  });

  it("prefers the teacher's weights when it has them", () => {
    const model = {
      weighted: true,
      groups: [
        { id: "t", name: "Tests", weight: 80, items: [{ id: "1", points: 100, score: 70 }] },
        { id: "h", name: "Homework", weight: 20, items: [{ id: "2", points: 10, score: 10 }] },
      ],
    };
    const s = classStanding({ currentScore: null, items: [], model });
    expect(s).toMatchObject({ kind: "percent", pct: 76, source: "weighted" });
  });

  it("averages letter grades and counts complete/incomplete", () => {
    expect(classStanding({ currentScore: null, items: [item({ id: "a", pointsPossible: 0, grade: "A" }), item({ id: "b", pointsPossible: 0, grade: "B" })] })).toMatchObject({ kind: "percent", pct: 90, source: "letters" });
    expect(classStanding({ currentScore: null, items: [item({ id: "a", pointsPossible: 0, grade: "complete" }), item({ id: "b", pointsPossible: 0, grade: "incomplete" })] })).toEqual({ kind: "completion", done: 1, total: 2 });
    expect(classStanding({ currentScore: null, items: [item({ id: "a" })] })).toEqual({ kind: "none" });
  });
});

describe("letters and edges", () => {
  it("finds the next letter and the cushion", () => {
    expect(letterFor(89.4)).toBe("B+");
    expect(letterEdges(89.4).up).toEqual({ letter: "A-", by: 0.6 });
    expect(letterEdges(87.3).cushion).toEqual({ letter: "B", by: 0.3 });
    expect(letterEdges(97).up).toBeNull();
  });
});

describe("trend and catch-up", () => {
  it("compares the last three grades with before", () => {
    const items = [9, 9, 9, 6, 6, 6].map((s, i) => item({ id: String(i), score: s, at: `2026-11-0${i + 1}` }));
    expect(recentTrend(items)).toEqual({ delta: -30, recent: 60, before: 90 });
    expect(recentTrend(items.slice(0, 3))).toBeNull();
  });

  it("treats a missing zero as missing", () => {
    expect(catchUpGain([item({ id: "a", score: 9 }), item({ id: "b", missing: true, score: 0 })])?.after).toBe(90);
  });

  it("measures what missing work costs", () => {
    const g = catchUpGain([item({ id: "a", score: 9 }), item({ id: "b", missing: true })]);
    expect(g).toEqual({ gain: 45, count: 1, after: 90, now: 45, scored: 1 });
  });
});

describe("gradeInsights", () => {
  it("ranks missing work first and keeps one note per class", () => {
    const hist = [item({ id: "a", score: 9 }), item({ id: "a2", score: 9 }), item({ id: "a3", score: 9 }), item({ id: "b", missing: true })];
    const eng = [item({ id: "c", score: 8.94 })];
    const out = gradeInsights([
      { id: "h", name: "History", standing: classStanding({ currentScore: null, items: hist }), items: hist },
      { id: "e", name: "English", standing: classStanding({ currentScore: null, items: eng }), items: eng },
    ]);
    expect(out.map((i) => i.id)).toEqual(["catch:h", "up:e"]);
    expect(out[0].title).toBe("1 missing assignment could cost History about 22.5 points");
    expect(out[1].title).toBe("0.6 points from an A- in English");
  });

  it("gives no numbers when there are too few grades to trust", () => {
    const few = [item({ id: "a", score: 9 }), item({ id: "b", missing: true })];
    const [i] = gradeInsights([{ id: "p", name: "Physics", standing: classStanding({ currentScore: null, items: few }), items: few }]);
    expect(i.title).toBe("Physics has 1 missing assignment");
  });
});
