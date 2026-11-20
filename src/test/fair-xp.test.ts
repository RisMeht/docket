import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { computeProgress, RULES, type RAssignment, type RState, type RTask } from "@/lib/rewards/engine";

// Fair XP applies from RULES.fair.from (Mon Nov 23 2026). This week:
// Mon Dec 7 .. Sun Dec 13 2026, New York.
const TZ = "America/New_York";
const START = "2026-11-30T12:00:00Z";
const state = (over: Partial<RState> = {}): RState => ({ startedAt: START, awarded: [], frozenDays: [], ...over });
const at = (day: string, hour = 16) => DateTime.fromISO(day, { zone: TZ }).set({ hour }).toUTC().toISO()!;

let n = 0;
const a = (o: Partial<RAssignment> = {}): RAssignment => ({
  id: `f${n++}`,
  name: "HW",
  dueAt: at("2026-12-11", 23),
  completed: true,
  completedAt: null,
  submittedAt: at("2026-12-09"),
  points: 10,
  excused: false,
  digital: true,
  courseId: "c1",
  ...o,
});
const run = (assignments: RAssignment[], now = "2026-12-14T17:00:00Z", tasks: RTask[] = [], st = state()) =>
  computeProgress({ assignments, tasks, state: st, timezone: TZ, now: new Date(now), seed: "u1" });
const work = (p: ReturnType<typeof run>) => p.events.filter((e) => e.kind === "assignment").reduce((x, e) => x + e.xp, 0);

describe("fair XP: class size", () => {
  it("a class that splits work into many small pieces isn't worth 10x a class with one big piece", () => {
    const many = run(Array.from({ length: 15 }, () => a({ points: 1, courseId: "checks" })));
    const one = run([a({ points: 100, courseId: "essay" })]);
    // Old rules: 15 x 18 = 270 vs 23 (about 12x). Fair: under 2.5x.
    expect(work(many) / work(one)).toBeLessThan(2.5);
    expect(work(one)).toBeGreaterThanOrEqual(RULES.fair.floor + RULES.fair.pool);
  });

  it("splits a class-week's pool by size, so a test is worth more than a worksheet", () => {
    const p = run([a({ id: "ws", name: "Worksheet", points: 5 }), a({ id: "test", name: "Test", points: 100 })]);
    const xp = (label: string) => p.events.find((e) => e.label === label)!.xp;
    expect(xp("Test")).toBeGreaterThan(xp("Worksheet") * 2);
  });

  it("different weeks of the same class have separate pools", () => {
    const p = run([a({ points: 10 }), a({ points: 10, dueAt: at("2026-12-04", 23), submittedAt: at("2026-12-03") })]);
    const each = p.events.filter((e) => e.kind === "assignment").map((e) => e.xp);
    expect(each[0]).toBe(each[1]);
    expect(each[0]).toBeGreaterThanOrEqual(RULES.fair.floor + RULES.fair.pool);
  });
});

describe("fair XP: when you do the work", () => {
  const week = (finish: (i: number) => string) =>
    Array.from({ length: 20 }, (_, i) => a({ id: `w${i}`, courseId: `c${i % 4}`, dueAt: at("2026-12-13", 23), submittedAt: finish(i) }));

  it("doing the whole week in one sitting pays the same as spreading it out", () => {
    const batch = run(week(() => at("2026-12-07")));
    const spread = run(week((i) => at(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"][i % 4])));
    // Everything is due Sunday and finished 3+ days early either way.
    expect(batch.stats.assignmentsDone).toBe(20);
    expect(work(batch)).toBe(work(spread));
  });

  it("has no daily cap on assignments", () => {
    const p = run(Array.from({ length: 30 }, (_, i) => a({ id: `b${i}`, courseId: `k${i % 6}`, submittedAt: at("2026-12-09") })));
    expect(p.stats.assignmentsDone).toBe(30);
    expect(work(p)).toBeGreaterThan(RULES.dailyCeiling);
  });

  it("pays early more than on time, and late still pays most of it", () => {
    const xpFor = (submittedAt: string) => work(run([a({ submittedAt })]));
    const early = xpFor(at("2026-12-07"));
    const onTime = xpFor(at("2026-12-11", 20));
    const late = xpFor(at("2026-12-12"));
    expect(early).toBeGreaterThan(onTime);
    expect(late).toBeLessThan(onTime);
    expect(late).toBeGreaterThanOrEqual(Math.floor((RULES.fair.floor + RULES.fair.pool) * RULES.fair.late));
  });

  it("treats paper classes the same as Canvas classes", () => {
    const canvas = work(run([a({ digital: true, submittedAt: at("2026-12-10") })]));
    const paper = work(run([a({ digital: false, submittedAt: null, completedAt: at("2026-12-10") })]));
    expect(paper).toBe(canvas);
  });

  it("still pays half for Canvas work ticked off before Canvas sees it", () => {
    const seen = work(run([a({ submittedAt: at("2026-12-11", 20) })]));
    const ticked = work(run([a({ submittedAt: null, completedAt: at("2026-12-11", 20) })]));
    expect(ticked).toBeLessThan(seen);
    expect(ticked).toBeGreaterThan(0);
  });
});

describe("fair XP: streaks", () => {
  it("a weekday you were caught up on holds the streak", () => {
    // Done Mon and Wed. Nothing due Tue.
    const p = run(
      [a({ dueAt: at("2026-12-07", 23), submittedAt: at("2026-12-07") }), a({ dueAt: at("2026-12-09", 23), submittedAt: at("2026-12-09") })],
      "2026-12-09T22:00:00Z"
    );
    expect(p.streak).toBe(2);
  });

  it("a weekday with work left undone still breaks it", () => {
    const p = run(
      [
        a({ dueAt: at("2026-12-07", 23), submittedAt: at("2026-12-07") }),
        a({ dueAt: at("2026-12-08", 23), completed: false, submittedAt: null }),
        a({ dueAt: at("2026-12-09", 23), submittedAt: at("2026-12-09") }),
      ],
      "2026-12-09T22:00:00Z"
    );
    expect(p.streak).toBe(1);
  });

  it("isn't at risk today if everything due today is done", () => {
    const p = run([a({ dueAt: at("2026-12-07", 23), submittedAt: at("2026-12-07") }), a({ dueAt: at("2026-12-08", 23), submittedAt: at("2026-12-07", 18) })], "2026-12-08T17:00:00Z");
    expect(p.streakAtRisk).toBe(false);
  });
});

describe("fair XP: bonuses anyone can reach", () => {
  it("clears a day and a week with just one thing due", () => {
    const p = run([a({ dueAt: at("2026-12-09", 23), submittedAt: at("2026-12-08") })]);
    expect(p.events.some((e) => e.kind === "day" && e.xp === RULES.fair.clearTheDay)).toBe(true);
    expect(p.events.some((e) => e.kind === "week" && e.xp === RULES.fair.cleanWeek)).toBe(true);
  });

  it("never asks for something due today when nothing is, and never asks for before-noon", () => {
    // Nothing is due at all: no "today", no "ahead", no "morning".
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      const p = run([], `${day}T17:00:00Z`);
      const ids = p.quests.map((q) => q.id);
      expect(ids).not.toContain("today");
      expect(ids).not.toContain("ahead");
      expect(ids).not.toContain("morning");
    }
  });
});

describe("fair XP: older work keeps the old rules", () => {
  it("doesn't change XP for work finished before the switch", () => {
    const old = a({ dueAt: "2026-10-14T20:00:00Z", submittedAt: null, completedAt: "2026-10-14T15:00:00Z", digital: false, points: 10 });
    const p = computeProgress({ assignments: [old], tasks: [], state: { startedAt: "2026-10-05T12:00:00Z", awarded: [], frozenDays: [] }, timezone: TZ, now: new Date("2026-10-14T16:00:00Z"), seed: "u1" });
    expect(work(p)).toBe(RULES.assignmentBase + 5);
  });
});
