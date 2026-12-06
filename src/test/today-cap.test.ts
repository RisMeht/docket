import { describe, expect, it } from "vitest";
import { RULES, type XpEvent } from "@/lib/rewards/engine";
import { todayCap } from "@/lib/rewards/today-cap";

const ev = (kind: XpEvent["kind"], xp: number, day = "2026-12-06"): XpEvent => ({ at: `${day}T15:00:00Z`, day, label: `${kind} ${xp}`, xp, kind });

describe("today's XP against the daily cap", () => {
  it("adds up today's task XP and leaves other days out", () => {
    const c = todayCap({ today: "2026-12-06", todayXp: 40, events: [ev("task", 8), ev("task", 6), ev("assignment", 26), ev("task", 30, "2026-12-05")] });
    expect(c).toMatchObject({ xp: 40, taskXp: 14, tasks: 2, taskXpCap: RULES.taskXpPerDay, tasksCapped: false, ceilingHit: false });
  });

  it("is capped once tasks reach the XP limit", () => {
    const c = todayCap({ today: "2026-12-06", todayXp: 30, events: [ev("task", 12), ev("task", 12), ev("task", 6), ev("task", 0)] });
    expect(c.taskXp).toBe(RULES.taskXpPerDay);
    expect(c.tasksCapped).toBe(true);
  });

  it("is capped once the daily task count is used up", () => {
    const events = Array.from({ length: RULES.tasksPerDay }, () => ev("task", 1));
    expect(todayCap({ today: "2026-12-06", todayXp: 5, events }).tasksCapped).toBe(true);
  });

  it("flags the overall ceiling", () => {
    const c = todayCap({ today: "2026-12-06", todayXp: 900, events: [ev("assignment", RULES.fair.dailyCeiling)] }, Date.parse("2026-12-06T16:00:00Z"));
    expect(c.ceilingHit).toBe(true);
  });
});
