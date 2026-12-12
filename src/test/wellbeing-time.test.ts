import { describe, expect, it } from "vitest";
import { dayKey, FOCUS_NUDGE_TTL_MS, nudgeIsCurrent, pickNudge, wallClockIn } from "@/lib/wellbeing";
import { DEFAULT_WELLBEING, parseWellbeing } from "@/lib/wellbeing-prefs";

// Thursday Dec 10, 2026. Instants are absolute (UTC); the zone decides the wall clock.
const utc = (s: string) => Date.parse(`${s}Z`);
const late = (ms: number, tz: string) => {
  const now = wallClockIn(ms, tz)!;
  return pickNudge({ now, prefs: DEFAULT_WELLBEING, focusMinutes: 0, dueSoon: 0 })?.kind === "lateNight";
};

describe("wellbeing nudges use the student's local time", () => {
  it("reads the wall clock in the given zone, not the server's", () => {
    const ms = utc("2026-12-10T18:30:00"); // 10:30 AM in Los Angeles
    expect(wallClockIn(ms, "America/Los_Angeles")!.getHours()).toBe(10);
    expect(wallClockIn(ms, "America/New_York")!.getHours()).toBe(13);
    expect(wallClockIn(ms, "Asia/Kolkata")!.getHours()).toBe(0); // 12:00 AM Fri
    expect(dayKey(wallClockIn(ms, "Asia/Kolkata")!)).toBe("2026-12-11");
    expect(wallClockIn(ms, null)).toBeNull();
    expect(wallClockIn(ms, "Not/AZone")).toBeNull();
  });

  const zones = ["America/Los_Angeles", "America/New_York", "Europe/London", "Asia/Kolkata", "Australia/Sydney"];
  // Local Thursday times, turned into each zone's instant.
  const localThu = (hh: number, mm: number, tz: string) => {
    // find the instant whose wall clock in tz is Thu Dec 10 hh:mm
    for (let off = -14 * 60; off <= 14 * 60; off += 15) {
      const ms = Date.UTC(2026, 11, 10, hh, mm) - off * 60_000;
      const w = wallClockIn(ms, tz)!;
      if (w.getDate() === 10 && w.getHours() === hh && w.getMinutes() === mm) return ms;
    }
    throw new Error("no instant");
  };

  for (const tz of zones) {
    it(`${tz}: late only between 12:30 and 5 AM on a school night`, () => {
      expect(late(localThu(1, 0, tz), tz)).toBe(true); // Wed night, 1 AM Thu
      expect(late(localThu(4, 59, tz), tz)).toBe(true);
      expect(late(localThu(5, 0, tz), tz)).toBe(false);
      expect(late(localThu(10, 30, tz), tz)).toBe(false); // morning
      expect(late(localThu(15, 0, tz), tz)).toBe(false); // afternoon
      expect(late(localThu(22, 30, tz), tz)).toBe(false); // evening, not yet late
      expect(late(localThu(0, 15, tz), tz)).toBe(false);
    });
  }

  it("a Los Angeles student at 9:30 PM isn't late just because it's 12:30 AM in New York", () => {
    const ms = utc("2026-12-10T05:30:00"); // Wed 9:30 PM LA = Thu 12:30 AM NY
    expect(late(ms, "America/New_York")).toBe(true);
    expect(late(ms, "America/Los_Angeles")).toBe(false);
  });

  it("weekend mornings are never school nights", () => {
    expect(late(utc("2026-12-12T09:00:00"), "America/Los_Angeles")).toBe(false); // Sat 1 AM LA
    expect(late(utc("2026-12-13T09:00:00"), "America/Los_Angeles")).toBe(false); // Sun 1 AM LA
    expect(late(utc("2026-12-14T09:00:00"), "America/Los_Angeles")).toBe(true); // Mon 1 AM LA (Sunday night)
  });
});

describe("a picked nudge expires once it stops being true", () => {
  const tz = "America/Los_Angeles";
  const lateNote = { kind: "lateNight", at: utc("2026-12-10T09:00:00") }; // picked 1 AM LA

  it("late-night note picked at 1 AM is gone at 10:30 AM the same day", () => {
    const at1 = utc("2026-12-10T09:00:00");
    const at1030 = utc("2026-12-10T18:30:00");
    expect(nudgeIsCurrent(lateNote, wallClockIn(at1, tz)!, at1)).toBe(true);
    expect(nudgeIsCurrent(lateNote, wallClockIn(at1030, tz)!, at1030)).toBe(false);
    expect(nudgeIsCurrent(lateNote, wallClockIn(utc("2026-12-10T22:00:00"), tz)!, utc("2026-12-10T22:00:00"))).toBe(false); // 2 PM
  });

  it("an old stored late-night note without a time also expires", () => {
    const at1030 = utc("2026-12-10T18:30:00");
    const stored = parseWellbeing(JSON.stringify({ nudgeDay: "2026-12-10", nudge: { kind: "lateNight", title: "It's late on a school night", body: "x" } }));
    expect(stored.nudge?.at).toBeNull();
    expect(nudgeIsCurrent(stored.nudge!, wallClockIn(at1030, tz)!, at1030)).toBe(false);
  });

  it("a break note lasts two hours", () => {
    const at = utc("2026-12-10T20:00:00");
    const n = { kind: "focusBreak", at };
    expect(nudgeIsCurrent(n, wallClockIn(at + 60 * 60_000, tz)!, at + 60 * 60_000)).toBe(true);
    expect(nudgeIsCurrent(n, wallClockIn(at + FOCUS_NUDGE_TTL_MS, tz)!, at + FOCUS_NUDGE_TTL_MS)).toBe(false);
    expect(nudgeIsCurrent({ kind: "focusBreak" }, new Date(), Date.now())).toBe(false);
  });

  it("overload and late-week notes stay for the day", () => {
    const ms = utc("2026-12-10T18:30:00");
    expect(nudgeIsCurrent({ kind: "overload" }, wallClockIn(ms, tz)!, ms)).toBe(true);
    expect(nudgeIsCurrent({ kind: "lateWeek" }, wallClockIn(ms, tz)!, ms)).toBe(true);
    expect(nudgeIsCurrent({ kind: "mystery" }, wallClockIn(ms, tz)!, ms)).toBe(false);
  });
});
