import { describe, expect, it, vi } from "vitest";
import { DateTime } from "luxon";
import { isSundayEvening, weekPreview } from "@/lib/week-preview";
import { DEFAULT_WELLBEING, parseWellbeing } from "@/lib/wellbeing-prefs";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const zone = "America/Los_Angeles";
const sun = DateTime.fromISO("2026-12-20T18:00", { zone });

describe("Sunday reset", () => {
  it("is on for everyone by default and shows on Sunday evenings only", () => {
    expect(DEFAULT_WELLBEING.sundayReset).toBe(true);
    expect(parseWellbeing("{}").sundayReset).toBe(true);
    expect(parseWellbeing('{"sundayReset":false}').sundayReset).toBe(false);
    expect(isSundayEvening(sun)).toBe(true);
    expect(isSundayEvening(sun.set({ hour: 11 }))).toBe(false);
    expect(isSundayEvening(sun.plus({ days: 1 }))).toBe(false);
  });
  it("counts the next seven days, finds heavy days and where to start", () => {
    const at = (d: string) => DateTime.fromISO(d, { zone }).toUTC().toISO();
    const items = [
      { title: "A", dueAt: at("2026-12-22T09:00"), done: false },
      { title: "B", dueAt: at("2026-12-22T10:00"), done: false },
      { title: "C", dueAt: at("2026-12-22T23:00"), done: false },
      { title: "D", dueAt: at("2026-12-21T08:00"), done: false },
      { title: "done", dueAt: at("2026-12-21T08:00"), done: true },
      { title: "today", dueAt: at("2026-12-20T20:00"), done: false },
      { title: "far", dueAt: at("2027-01-05T08:00"), done: false },
      { title: "none", dueAt: null, done: false },
    ];
    const w = weekPreview(items, sun);
    expect(w.total).toBe(4);
    expect(w.heavy.map((d) => d.label)).toEqual(["Tue"]);
    expect(w.first.map((f) => f.title)).toEqual(["D", "A", "B"]);
    expect(w.days).toHaveLength(7);
  });
});

describe("shake to report a glitch", () => {
  it("needs three jolts within a second", async () => {
    const { isShake } = await import("@/components/glitch-report");
    expect(isShake([0, 300, 600], 700)).toBe(true);
    expect(isShake([0, 600], 700)).toBe(false);
    expect(isShake([0, 300, 1600], 1700)).toBe(false);
  });
});
