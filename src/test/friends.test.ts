import { describe, expect, it } from "vitest";
import { buddyStreak, nextMilestone, pairKey, unpaidMilestones, type Days } from "@/lib/friends-rules";
import { gemsFor, REFERRAL_GEMS } from "@/lib/referral-tiers";

const days = (active: string[], held: string[] = []): Days => ({ active: new Set(active), held: new Set(held) });
// Mon Dec 7 .. Fri Dec 11 2026, then the weekend, then Mon Dec 14.

describe("buddy streaks", () => {
  it("counts days you both finished something", () => {
    const b = buddyStreak(days(["2026-12-07", "2026-12-08", "2026-12-09"]), days(["2026-12-07", "2026-12-08", "2026-12-09"]), "2026-12-07", "2026-12-09");
    expect(b.streak).toBe(3);
    expect(b.today).toEqual({ you: true, them: true });
  });

  it("isn't broken by today before either of you has gone, or by a weekend", () => {
    const both = ["2026-12-10", "2026-12-11", "2026-12-14"];
    expect(buddyStreak(days(both), days(both), "2026-12-10", "2026-12-15").streak).toBe(3);
  });

  it("holds on a day one of you was busy and the other was caught up", () => {
    const b = buddyStreak(days(["2026-12-07", "2026-12-08", "2026-12-09"]), days(["2026-12-07", "2026-12-09"], ["2026-12-08"]), "2026-12-07", "2026-12-09");
    expect(b.streak).toBe(2);
  });

  it("breaks when one of you missed a school day with work left", () => {
    const b = buddyStreak(days(["2026-12-07", "2026-12-08", "2026-12-09"]), days(["2026-12-07", "2026-12-09"]), "2026-12-07", "2026-12-09");
    expect(b.streak).toBe(1);
    expect(b.best).toBe(1);
  });

  it("starts from the day you became friends", () => {
    const all = ["2026-12-07", "2026-12-08", "2026-12-09"];
    expect(buddyStreak(days(all), days(all), "2026-12-09", "2026-12-09").streak).toBe(1);
  });

  it("pays each milestone once", () => {
    expect(unpaidMilestones(8, []).map((m) => m.days)).toEqual([3, 7]);
    expect(unpaidMilestones(8, [3]).map((m) => m.days)).toEqual([7]);
    expect(nextMilestone(8)?.days).toBe(14);
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
  });
});

describe("invite gems", () => {
  it("pays what was promised when they joined, even after a campaign ends", () => {
    expect(gemsFor({ by: { userId: "x", at: "", mult: 2 } }, 1)).toBe(REFERRAL_GEMS * 2);
    expect(gemsFor({ by: { userId: "x", at: "" } }, 2)).toBe(REFERRAL_GEMS * 2);
    expect(gemsFor({ by: { userId: "x", at: "" } }, 1)).toBe(REFERRAL_GEMS);
  });
});
