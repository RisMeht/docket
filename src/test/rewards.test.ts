import { describe, expect, it } from "vitest";
import { computeProgress, leagueMoves, leagueXpForWeek, levelFor, levelStart, RULES, type RAssignment, type RState, type RTask } from "@/lib/rewards/engine";

const TZ = "America/New_York";
// Wednesday Oct 14 2026, noon in New York.
const NOW = new Date("2026-10-14T16:00:00Z");
const START = "2026-10-05T12:00:00Z";
const state = (over: Partial<RState> = {}): RState => ({ startedAt: START, awarded: [], frozenDays: [], ...over });

let n = 0;
const a = (o: Partial<RAssignment> = {}): RAssignment => ({
  id: `a${n++}`,
  name: "HW",
  dueAt: "2026-10-14T20:00:00Z",
  completed: true,
  completedAt: "2026-10-14T15:00:00Z",
  submittedAt: null,
  points: 10,
  excused: false,
  ...o,
});
const t = (o: Partial<RTask> = {}): RTask => ({ id: `t${n++}`, title: "Read", createdAt: "2026-10-14T10:00:00Z", completed: true, completedAt: "2026-10-14T15:00:00Z", steps: 0, focusMinutes: null, ...o });
const run = (assignments: RAssignment[], tasks: RTask[] = [], st = state(), now = NOW) => computeProgress({ assignments, tasks, state: st, timezone: TZ, now, seed: "u1" });
const activity = (p: ReturnType<typeof run>) => p.events.filter((e) => e.kind === "assignment" || e.kind === "task").reduce((x, e) => x + e.xp, 0);

describe("levels", () => {
  it("rises smoothly and monotonically", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(levelStart(2))).toBe(2);
    expect(levelFor(levelStart(2) - 1)).toBe(1);
    for (let l = 1; l < 40; l++) expect(levelStart(l + 1)).toBeGreaterThan(levelStart(l));
  });
});

describe("earning", () => {
  it("pays base plus points bonus and a welcome gift", () => {
    const p = run([a({ points: 10 })]);
    expect(activity(p)).toBe(RULES.assignmentBase + 5);
    expect(p.events.some((e) => e.kind === "gift")).toBe(true);
  });
  it("pays the early bonus only for verified turn-ins", () => {
    const early = { dueAt: "2026-10-20T20:00:00Z" };
    const self = run([a({ ...early })]);
    const verified = run([a({ ...early, submittedAt: "2026-10-14T15:00:00Z" })]);
    expect(activity(verified) - activity(self)).toBe(RULES.earlyThreeDays + RULES.turnedIn);
  });
  it("gives nothing for ticking off something due 7+ days away", () => {
    const p = run([a({ dueAt: "2026-11-30T20:00:00Z" })]);
    expect(activity(p)).toBe(0);
    expect(p.stats.totalDone).toBe(0);
  });
  it("ignores everything before the student started", () => {
    const p = run([a({ completedAt: "2026-10-01T15:00:00Z", dueAt: "2026-10-01T20:00:00Z" })]);
    expect(activity(p)).toBe(0);
  });
  it("ignores excused work and anything not currently done", () => {
    expect(activity(run([a({ excused: true }), a({ completed: false })]))).toBe(0);
  });
});

describe("loopholes", () => {
  it("done, undone, done again nets exactly one payout", () => {
    const once = run([a({ id: "x" })]);
    const undone = run([a({ id: "x", completed: false, completedAt: null })]);
    const redone = run([a({ id: "x", completedAt: "2026-10-14T15:30:00Z" })]);
    expect(activity(undone)).toBe(0);
    expect(activity(redone)).toBe(activity(once));
  });
  it("tasks made and finished within 15 minutes earn nothing", () => {
    const p = run([], [t({ createdAt: "2026-10-14T14:55:00Z", completedAt: "2026-10-14T15:00:00Z" })]);
    expect(activity(p)).toBe(0);
  });
  it("counts one task per title per day and caps tasks per day", () => {
    const same = Array.from({ length: 10 }, () => t({ title: "Study" }));
    expect(run([], same).stats.tasksDone).toBe(1);
    const many = Array.from({ length: 30 }, (_, i) => t({ title: `Thing ${i}` }));
    const p = run([], many);
    expect(p.stats.tasksDone).toBe(RULES.tasksPerDay);
    expect(activity(p)).toBeLessThanOrEqual(RULES.taskXpPerDay);
  });
  it("caps assignments and total activity XP per day", () => {
    const lots = Array.from({ length: 40 }, () => a({ points: 100, submittedAt: "2026-10-14T15:00:00Z", dueAt: "2026-10-25T20:00:00Z" }));
    const p = run(lots);
    expect(p.stats.assignmentsDone).toBe(RULES.assignmentsPerDay);
    expect(activity(p)).toBeLessThanOrEqual(RULES.dailyCeiling);
  });
  it("needs real assignments due to clear a day or a week", () => {
    expect(run([a()]).stats.perfectDays).toBe(0);
    const two = run([a({ dueAt: "2026-10-12T20:00:00Z", completedAt: "2026-10-12T15:00:00Z" }), a({ dueAt: "2026-10-12T21:00:00Z", completedAt: "2026-10-12T16:00:00Z" })]);
    expect(two.stats.perfectDays).toBe(1);
  });
  it("a badge bonus stays after the work is undone, so redoing can't pay twice", () => {
    const first = run([a()]);
    expect(first.badges.find((b) => b.id === "first")!.earned).toBe(true);
    const undone = run([a({ completed: false, completedAt: null })], [], state({ awarded: ["first"] }));
    const redone = run([a()], [], state({ awarded: ["first"] }));
    expect(undone.earned).toBe(RULES.welcomeGift + 5);
    expect(redone.earned).toBe(first.earned);
  });
});

describe("streaks", () => {
  const day = (d: string) => ({ completedAt: `${d}T15:00:00Z`, dueAt: `${d}T20:00:00Z` });
  it("counts consecutive days and treats weekends as free", () => {
    // Thu Oct 8, Fri Oct 9, (weekend), Mon Oct 12, Tue Oct 13, Wed Oct 14
    const days = ["2026-10-08", "2026-10-09", "2026-10-12", "2026-10-13", "2026-10-14"];
    const p = run(days.map((d) => a(day(d))));
    expect(p.streak).toBe(5);
  });
  it("breaks on a missed weekday and can be covered by a freeze", () => {
    const days = ["2026-10-08", "2026-10-09", "2026-10-13", "2026-10-14"]; // Mon the 12th missed
    expect(run(days.map((d) => a(day(d)))).streak).toBe(2);
    const covered = run(days.map((d) => a(day(d))), [], state({ frozenDays: ["2026-10-12"] }));
    expect(covered.streak).toBe(4);
    expect(run(days.map((d) => a(day(d)))).uncovered).toEqual(["2026-10-12"]);
  });
  it("is at risk when nothing is done yet today", () => {
    const p = run([a({ ...day("2026-10-13") })]);
    expect(p.streak).toBe(1);
    expect(p.streakAtRisk).toBe(true);
  });
});

describe("quests", () => {
  it("are three, stable for a date and student, and complete from activity", () => {
    const p = run([]);
    expect(p.quests).toHaveLength(3);
    expect(run([]).quests.map((q) => q.id)).toEqual(p.quests.map((q) => q.id));
    expect(p.quests.every((q) => !q.done)).toBe(true);
  });
});

describe("unverified work and leagues", () => {
  it("pays half for ticking off Canvas-submitted work until the turn-in is confirmed", () => {
    const base = { points: 0 };
    const self = run([a({ ...base, digital: true })]);
    const verified = run([a({ ...base, digital: true, submittedAt: "2026-10-14T15:00:00Z" })]);
    expect(activity(self)).toBe(Math.floor(RULES.assignmentBase * RULES.unverifiedShare));
    expect(activity(verified)).toBeGreaterThan(activity(self));
    // on paper / nothing to hand in is paid in full
    expect(activity(run([a({ ...base, digital: false })]))).toBe(RULES.assignmentBase);
  });
  it("counts only confirmed work toward the league, and caps tasks", () => {
    const monday = "2026-10-12";
    const self = run([a({ digital: true })]);
    expect(leagueXpForWeek(self.events, monday)).toBe(0);
    const ok = run([a({ digital: true, submittedAt: "2026-10-14T15:00:00Z" })]);
    expect(leagueXpForWeek(ok.events, monday)).toBeGreaterThan(0);
    const tasks = run([], Array.from({ length: 5 }, (_, i) => t({ title: `T${i}`, steps: 5 })));
    expect(leagueXpForWeek(tasks.events, monday)).toBeLessThanOrEqual(RULES.taskLeaguePerDay);
  });
  it("moves a sensible share up and down", () => {
    expect(leagueMoves(30, 2)).toEqual({ up: 10, down: 5 });
    expect(leagueMoves(30, 0)).toEqual({ up: 10, down: 0 });
    expect(leagueMoves(6, 2).down).toBe(0);
    expect(leagueMoves(30, 9).up).toBe(0);
  });
});
