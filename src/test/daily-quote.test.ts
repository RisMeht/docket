import { describe, expect, it } from "vitest";
import { QUOTES, quoteFor } from "@/lib/daily-quote";
import { parseWellbeing, trimDays } from "@/lib/wellbeing-prefs";

describe("daily quote", () => {
  it("has about 120 short, unique, attributed quotes", () => {
    expect(QUOTES.length).toBeGreaterThanOrEqual(110);
    expect(new Set(QUOTES.map((q) => q.text)).size).toBe(QUOTES.length);
    for (const q of QUOTES) {
      expect(q.by.trim().length).toBeGreaterThan(2);
      expect(q.text.split(/\s+/).length).toBeLessThanOrEqual(27);
    }
  });
  it("is the same for a date and changes day to day", () => {
    expect(quoteFor("2026-12-09")).toBe(quoteFor("2026-12-09"));
    expect(quoteFor("2026-12-09")).not.toBe(quoteFor("2026-12-10"));
  });
  it("walks the whole list before repeating", () => {
    const seen = new Set<string>();
    const start = Date.UTC(2027, 0, 1);
    for (let i = 0; i < QUOTES.length; i++) seen.add(quoteFor(new Date(start + i * 86_400_000).toISOString().slice(0, 10)).text);
    expect(seen.size).toBe(QUOTES.length);
  });
});

describe("wellbeing prefs", () => {
  it("defaults: nudges on; quote (simplify pass) and mood check-in off", () => {
    const p = parseWellbeing(null);
    expect(p.focusBreak && p.overload).toBe(true);
    expect(p.quote).toBe(false);
    expect(p.mood).toBe(false);
    expect(parseWellbeing("{bad").quote).toBe(false);
  });
  it("keeps only 7 days of history", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-09"];
    expect(trimDays(days, (d) => d, "2026-12-09")).toEqual(["2026-12-03", "2026-12-09"]);
  });
});

import { crisisSignal, lateNightsThisWeek, lateSchoolNight, moodReply, pickNudge } from "@/lib/wellbeing";
import { DEFAULT_WELLBEING } from "@/lib/wellbeing-prefs";

describe("wellbeing nudges", () => {
  const at = (s: string) => new Date(s);
  it("late check-offs only count on school nights after 12:30 AM", () => {
    expect(lateSchoolNight(at("2026-12-08T00:45:00"))).toBe("2026-12-07"); // Tue 12:45 AM -> Monday night
    expect(lateSchoolNight(at("2026-12-08T00:15:00"))).toBeNull();
    expect(lateSchoolNight(at("2026-12-12T01:00:00"))).toBeNull(); // Saturday morning
    expect(lateSchoolNight(at("2026-12-08T06:00:00"))).toBeNull();
  });
  it("counts late nights in the last 7 days", () => {
    expect(lateNightsThisWeek(["2026-12-01", "2026-12-07", "2026-12-08", "2026-12-09"], "2026-12-09")).toBe(3);
  });
  it("picks one nudge, overload first, never twice a day", () => {
    const base = { prefs: DEFAULT_WELLBEING, focusMinutes: 200, dueSoon: 7, now: at("2026-12-09T15:00:00") };
    expect(pickNudge(base)?.kind).toBe("overload");
    expect(pickNudge({ ...base, dueSoon: 2 })?.kind).toBe("focusBreak");
    expect(pickNudge({ ...base, dueSoon: 2 })?.title).toBe("You've been at it for 3 hours");
    expect(pickNudge({ ...base, dueSoon: 2, focusMinutes: 20 })).toBeNull();
    expect(pickNudge({ ...base, prefs: { ...DEFAULT_WELLBEING, nudgeDay: "2026-12-09" } })).toBeNull();
    expect(pickNudge({ ...base, prefs: { ...DEFAULT_WELLBEING, overload: false, focusBreak: false } })).toBeNull();
    expect(pickNudge({ ...base, dueSoon: 0, focusMinutes: 0, prefs: { ...DEFAULT_WELLBEING, lateDays: ["2026-12-06", "2026-12-07", "2026-12-08"] } })?.kind).toBe("lateWeek");
  });
  it("never labels a mood, offers a plan on hard days", () => {
    expect(moodReply(1).offerPlan).toBe(true);
    expect(moodReply(5).offerPlan).toBe(false);
    for (const m of [1, 2, 3, 4, 5] as const) expect(moodReply(m).text).not.toMatch(/depress|anxi|disorder/i);
  });
  it("spots crisis language without flagging homework talk", () => {
    for (const t of ["i want to kill myself", "I've been thinking about suicide", "i dont want to be alive anymore", "everyone would be better off without me", "I keep hurting myself"]) expect(crisisSignal(t)).toBe(true);
    for (const t of ["this essay is killing me", "help me with my bio homework", "I could die of boredom in chem", "kill the process"]) expect(crisisSignal(t)).toBe(false);
  });
});
