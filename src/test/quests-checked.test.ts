import { describe, expect, it } from "vitest";
import { computeProgress, questsForDay, type QuestReality, type RAssignment, type RState, type RTask } from "@/lib/rewards/engine";

const TZ = "America/New_York";
const START = "2026-12-01T12:00:00Z";
const state: RState = { startedAt: START, awarded: [], frozenDays: [] };
const empty: QuestReality = { openDueToday: 0, openDueLater: 0, openOther: 0, openTasks: 0, addedToday: 0, hour: 10, minutesLeft: 840 };

let n = 0;
const a = (o: Partial<RAssignment> = {}): RAssignment => ({ id: `a${n++}`, name: "HW", dueAt: "2026-12-10T20:00:00Z", completed: false, completedAt: null, submittedAt: null, points: 10, excused: false, ...o });
const t = (o: Partial<RTask> = {}): RTask => ({ id: `t${n++}`, title: "Read", createdAt: "2026-12-10T12:00:00Z", completed: false, completedAt: null, steps: 0, focusMinutes: null, ...o });
const run = (assignments: RAssignment[], tasks: RTask[], now: Date) => computeProgress({ assignments, tasks, state, timezone: TZ, now, seed: "u1" });

// Days across a month and several students, so every pick order is covered.
const days = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
const seeds = ["u1", "u2", "u3", "u4", "u5"];

describe("checked quests", () => {
  it("never offers something impossible on an empty day", () => {
    for (const d of days) for (const s of seeds) {
      const qs = questsForDay(d, s, empty);
      expect(qs).toHaveLength(3);
      expect(new Set(qs.map((x) => x.q.id)).size).toBe(3);
      for (const x of qs) expect(x.q.possible(empty, [])).toBe(true);
      expect(qs.map((x) => x.q.id)).not.toContain("today");
      expect(qs.map((x) => x.q.id)).not.toContain("task");
    }
  });

  it("still has three possible quests late at night with nothing open", () => {
    const late = { ...empty, hour: 23, minutesLeft: 10 };
    for (const d of days) for (const s of seeds) {
      const qs = questsForDay(d, s, late);
      expect(qs).toHaveLength(3);
      for (const x of qs) expect(x.q.possible(late, [])).toBe(true);
    }
  });

  it("no 'do something due today' when nothing is due today", () => {
    const r = { ...empty, openDueLater: 4, openTasks: 2 };
    for (const d of days) for (const s of seeds) expect(questsForDay(d, s, r).map((x) => x.q.id)).not.toContain("today");
  });

  it("swaps 'Beat the evening' after 6pm and keeps what was already done", () => {
    const evening = { ...empty, openDueLater: 3, openTasks: 3, hour: 19, minutesLeft: 300 };
    const finished = [{ kind: "task" as const, at: "2026-12-10T23:30:00Z", hour: 18, dueDay: null, day: "2026-12-10", early: false }];
    for (const d of days) for (const s of seeds) {
      const qs = questsForDay(d, s, evening, finished);
      expect(qs.map((x) => x.q.id)).not.toContain("evening");
      for (const x of qs) expect(x.done || x.q.possible(evening, finished)).toBe(true);
    }
  });

  it("keeps a quest you finished even when it couldn't be done again", () => {
    // Before 6pm you finished something; now it's 8pm with nothing open.
    const finished = [{ kind: "assignment" as const, at: "2026-12-10T21:00:00Z", hour: 16, dueDay: "2026-12-10", day: "2026-12-10", early: false }];
    const night = { ...empty, hour: 20, minutesLeft: 200 };
    for (const s of seeds) {
      const qs = questsForDay("2026-12-10", s, night, finished);
      for (const x of qs) if (["evening", "today", "one"].includes(x.q.id)) expect(x.done).toBe(true);
    }
  });

  it("computeProgress on an empty day offers only possible quests", () => {
    const p = run([], [], new Date("2026-12-12T15:00:00Z"));
    expect(p.quests).toHaveLength(3);
    for (const q of p.quests) expect(["one", "add", "plan", "add-finish", "week", "two", "three", "evening"]).toContain(q.id);
    expect(p.quests.map((q) => q.id)).not.toContain("today");
  });

  it("adding a task completes 'Add a task'", () => {
    const now = new Date("2026-12-12T18:00:00Z");
    const before = run([], [], now);
    const after = run([], [t({ createdAt: "2026-12-12T17:00:00Z" })], now);
    const added = after.quests.find((q) => q.id === "add" || q.id === "plan" || q.id === "week");
    if (before.quests.some((q) => q.id === "add")) expect(after.quests.find((q) => q.id === "add")?.done).toBe(true);
    expect(added).toBeTruthy();
  });

  it("a day before the switch keeps its old quests and XP", () => {
    const work = [a({ dueAt: "2026-12-03T20:00:00Z", completed: true, completedAt: "2026-12-03T17:00:00Z" })];
    const p1 = run(work, [], new Date("2026-12-08T15:00:00Z"));
    const p2 = run(work, [], new Date("2026-12-20T15:00:00Z"));
    const q = (p: typeof p1) => p.events.filter((e) => e.kind === "quest" && e.day === "2026-12-03").reduce((s, e) => s + e.xp, 0);
    expect(q(p2)).toBe(q(p1));
  });
});
