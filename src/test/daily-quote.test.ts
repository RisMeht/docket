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
  it("defaults: quote and nudges on, mood check-in off", () => {
    const p = parseWellbeing(null);
    expect(p.quote && p.focusBreak && p.overload).toBe(true);
    expect(p.mood).toBe(false);
    expect(parseWellbeing("{bad").quote).toBe(true);
  });
  it("keeps only 7 days of history", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-09"];
    expect(trimDays(days, (d) => d, "2026-12-09")).toEqual(["2026-12-03", "2026-12-09"]);
  });
});
