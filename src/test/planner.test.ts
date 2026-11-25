import { describe, expect, it } from "vitest";
import { CRUNCH_MINUTES, fitIn, guessMinutes, reshuffle, spread, studyDays, workload, type WorkItem } from "@/lib/planner";

const item = (id: string, minutes: number, due: string | null, extra: Partial<WorkItem> = {}): WorkItem => ({ kind: "assignment", id, title: id, course: null, color: null, due, planned: null, minutes, estimated: true, priority: null, ...extra });
const today = "2026-12-07";

describe("planner", () => {
  it("guesses longer for bigger assignments", () => {
    expect(guessMinutes(5)).toBeLessThan(guessMinutes(100));
    expect(guessMinutes(null)).toBe(30);
  });

  it("adds up each day, overdue work counts today", () => {
    const load = workload([item("a", 60, "2026-12-05"), item("b", 30, "2026-12-08"), item("c", 45, "2026-12-08", { planned: "2026-12-07" })], today, 3);
    expect(load.map((d) => d.minutes)).toEqual([105, 30, 0]);
  });

  it("spreads a crunch day onto lighter days without passing due dates", () => {
    const items = [item("a", 120, "2026-12-10"), item("b", 90, "2026-12-10"), item("c", 60, "2026-12-12")];
    const load = workload(items, today, 7);
    const moves = spread(load, "2026-12-10", today);
    expect(moves.length).toBeGreaterThan(0);
    const after = load.find((d) => d.day === "2026-12-10")!.minutes - moves.reduce((s, m) => s + m.item.minutes, 0);
    expect(after).toBeLessThanOrEqual(CRUNCH_MINUTES);
    for (const m of moves) {
      expect(m.to >= today).toBe(true);
      if (m.item.due) expect(m.to <= m.item.due).toBe(true);
    }
  });

  it("fits the most pressing whole items in the time", () => {
    const items = [item("late", 15, "2026-12-01"), item("big", 90, "2026-12-08"), item("soon", 10, "2026-12-08"), item("later", 20, "2026-12-20")];
    const { picks, used } = fitIn(items, 30, today);
    expect(picks.map((p) => p.id)).toEqual(["late", "soon"]);
    expect(used).toBe(25);
    expect(fitIn([item("big", 90, "2026-12-08")], 20, today).start?.id).toBe("big");
  });

  it("spreads study sessions before the test, more near the end", () => {
    const days = studyDays("2026-12-17", today, 4);
    expect(days).toHaveLength(4);
    expect(days[0] > today).toBe(true);
    expect(days.at(-1)! < "2026-12-17").toBe(true);
    expect(new Set(days).size).toBe(4);
    expect(studyDays("2026-12-08", today, 3)).toEqual(["2026-12-07"]);
  });

  it("moves missed sessions onto free days left", () => {
    const moved = reshuffle(2, "2026-12-12", today, ["2026-12-09"]);
    expect(moved).toHaveLength(2);
    for (const d of moved) expect(d >= today && d < "2026-12-12" && d !== "2026-12-09").toBe(true);
  });
});
