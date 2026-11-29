import { describe, expect, it } from "vitest";
import { ADVENT, HOLIDAY, adventDoors, canes, canesFromWork, holidayGems, holidayOn } from "@/lib/rewards/holiday";
import type { XpEvent } from "@/lib/rewards/engine";

const ev = (day: string, xp: number, kind: XpEvent["kind"] = "assignment"): XpEvent => ({ at: `${day}T20:00:00Z`, day, label: "x", xp, kind });

describe("holiday season", () => {
  it("is on from Dec 1 to Jan 4, and earlier only for a preview", () => {
    expect(holidayOn("2026-11-28")).toBe(false);
    expect(holidayOn("2026-11-28", true)).toBe(true);
    expect(holidayOn("2026-12-01")).toBe(true);
    expect(holidayOn("2027-01-04")).toBe(true);
    expect(holidayOn("2027-01-05", true)).toBe(false);
  });

  it("pays 5 canes a day plus 1 per 10 XP, capped at 30, from work only", () => {
    const { byDay, total } = canesFromWork([ev("2026-12-02", 42), ev("2026-12-02", 8), ev("2026-12-03", 900), ev("2026-12-04", 50, "badge"), ev("2026-11-30", 80)], "2026-12-05");
    expect(byDay["2026-12-02"]).toBe(10);
    expect(byDay["2026-12-03"]).toBe(30);
    expect(byDay["2026-12-04"]).toBeUndefined();
    expect(byDay["2026-11-30"]).toBeUndefined();
    expect(total).toBe(40);
  });

  it("opens weekday doors only if you worked that day, weekend doors always", () => {
    // Dec 5 and 6 2026 are a weekend.
    const doors = adventDoors("2026-12-07", new Set(["2026-12-02"]), [1]);
    const at = (n: number) => doors.find((d) => d.n === n)!.state;
    expect(at(1)).toBe("claimed");
    expect(at(2)).toBe("ready");
    expect(at(3)).toBe("missed");
    expect(at(5)).toBe("ready");
    expect(at(7)).toBe("today");
    expect(at(8)).toBe("locked");
  });

  it("counts every unspent cane as gems right away (Rewards 3: one currency)", () => {
    const events = [ev("2026-12-02", 100)];
    const h = { spent: 5, advent: [1, 3], extra: 0 };
    const w = canes(events, "2026-12-10", h);
    expect(w.balance).toBe(15 + ADVENT[1].canes! - 5);
    expect(holidayGems(events, "2026-12-10", h)).toBe(ADVENT[3].gems! + w.balance * HOLIDAY.rate);
    expect(holidayGems(events, "2027-01-05", h)).toBe(ADVENT[3].gems! + w.balance * HOLIDAY.rate);
  });
});

describe("holiday preview is look-only", () => {
  it("keeps every door shut before Dec 1, even in a preview with old claims", async () => {
    const { adventDoors } = await import("@/lib/rewards/holiday");
    const doors = adventDoors("2026-11-24", new Set(["2026-11-24"]), [1, 2, 3, 4], true);
    expect(doors.every((d) => d.state === "locked")).toBe(true);
  });
  it("clears preview progress once when the real season starts", async () => {
    const { seasonFresh } = await import("@/lib/rewards/holiday");
    expect(seasonFresh({ spent: 30, advent: [1, 2, 3, 4], extra: 50 }, "2026-11-30")).toBeNull();
    expect(seasonFresh({ spent: 30, advent: [1, 2, 3, 4], extra: 50 }, "2026-12-01")).toEqual({ spent: 0, advent: [], extra: 50, live: true });
    expect(seasonFresh({ spent: 0, advent: [1], extra: 0, live: true }, "2026-12-02")).toBeNull();
  });
});
