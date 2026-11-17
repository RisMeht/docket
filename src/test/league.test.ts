import { describe, expect, it } from "vitest";
import { chooseGroup, displayName, GROUP_SIZE, settleWeek } from "@/lib/rewards/league-rules";

const group = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i + 1}` }));

describe("displayName", () => {
  it("shows a first name and last initial only", () => {
    expect(displayName("Rishaan Mehta")).toBe("Rishaan M.");
    expect(displayName("  felix   de la cruz ")).toBe("felix C.");
    expect(displayName("Neel")).toBe("Neel");
    expect(displayName("")).toBe("Student");
    expect(displayName(null)).toBe("Student");
  });
});

describe("chooseGroup", () => {
  it("fills the first group, then opens the next", () => {
    const sizes = new Map<string, number>();
    const picks = Array.from({ length: 5 }, () => chooseGroup(sizes, 0, 2));
    expect(picks).toEqual([0, 0, 1, 1, 2]);
    expect(sizes.get("0|0")).toBe(2);
    expect(sizes.get("0|2")).toBe(1);
  });
  it("reuses a group that has room and keeps tiers apart", () => {
    const sizes = new Map([
      ["0|0", 2],
      ["0|1", 1],
      ["1|0", 0],
    ]);
    expect(chooseGroup(sizes, 0, 2)).toBe(1);
    expect(chooseGroup(sizes, 1, 2)).toBe(0);
    expect(chooseGroup(sizes, 2, 2)).toBe(0);
  });
  it("lets a whole school share one group", () => {
    const sizes = new Map<string, number>();
    const picks = Array.from({ length: 80 }, () => chooseGroup(sizes, 0));
    expect(new Set(picks)).toEqual(new Set([0]));
    expect(GROUP_SIZE).toBeGreaterThanOrEqual(100);
  });
});

describe("settleWeek", () => {
  it("promotes the top third who played", () => {
    const r = settleWeek({ tier: 0, xp: 120 }, group(9), "u1");
    expect(r.tier).toBe(1);
    expect(r.last).toMatchObject({ result: "promoted", rank: 1, size: 9, xp: 120 });
  });
  it("does not promote someone who earned nothing", () => {
    const r = settleWeek({ tier: 0, xp: 0 }, group(9), "u1");
    expect(r.tier).toBe(0);
    expect(r.last.result).toBe("stayed");
  });
  it("demotes the bottom of a group of eight or more, but never below Bronze", () => {
    const down = settleWeek({ tier: 2, xp: 5 }, group(10), "u10");
    expect(down.tier).toBe(1);
    expect(down.last.result).toBe("demoted");
    const bronze = settleWeek({ tier: 0, xp: 5 }, group(10), "u10");
    expect(bronze.tier).toBe(0);
    expect(bronze.last.result).toBe("stayed");
  });
  it("keeps the middle where it is and ignores small groups for demotion", () => {
    expect(settleWeek({ tier: 3, xp: 40 }, group(10), "u6").tier).toBe(3);
    expect(settleWeek({ tier: 3, xp: 1 }, group(5), "u5").tier).toBe(3);
  });
  it("does not move anyone who isn't in the group they're judged against", () => {
    const r = settleWeek({ tier: 1, xp: 99 }, group(9), "nobody");
    expect(r.tier).toBe(1);
    expect(r.last.rank).toBe(0);
  });
  it("stays at the top league", () => {
    const r = settleWeek({ tier: 9, xp: 300 }, group(9), "u1");
    expect(r.tier).toBe(9);
    expect(r.last.result).toBe("stayed");
  });
});

import { DIAMOND, ladderFrom, prizeFor, snapTier, stepDown, stepUp } from "@/lib/rewards/league-rules";
import { leagueMoves } from "@/lib/rewards/engine";

describe("league ladder (owner picks which leagues are on)", () => {
  it("always ends in Diamond, sorted, no duplicates", () => {
    expect(ladderFrom([2, 0, 0])).toEqual([0, 2, DIAMOND]);
    expect(ladderFrom([])).toEqual([DIAMOND]);
    expect(ladderFrom(null)).toHaveLength(10);
  });
  it("moves along only the leagues that are on", () => {
    const ladder = ladderFrom([0, 2]); // Bronze, Gold, Diamond
    expect(stepUp(0, ladder)).toBe(2);
    expect(stepUp(2, ladder)).toBe(DIAMOND);
    expect(stepUp(DIAMOND, ladder)).toBe(DIAMOND);
    expect(stepDown(DIAMOND, ladder)).toBe(2);
    expect(stepDown(0, ladder)).toBe(0);
    // Someone in Sapphire (3, now off) lands in Gold.
    expect(snapTier(3, ladder)).toBe(2);
  });
  it("settles a week on the short ladder, Diamond can't go higher", () => {
    const ladder = ladderFrom([0, 2]);
    expect(settleWeek({ tier: 2, xp: 50 }, group(9), "u1", ladder).tier).toBe(DIAMOND);
    expect(settleWeek({ tier: DIAMOND, xp: 50 }, group(9), "u1", ladder).tier).toBe(DIAMOND);
    expect(leagueMoves(30, DIAMOND, ladder).up).toBe(0);
    expect(leagueMoves(30, 0, ladder).down).toBe(0);
    expect(leagueMoves(30, 2, ladder).down).toBeGreaterThan(0);
  });
});

describe("weekly prizes", () => {
  const ladder = ladderFrom([0, 1, 2]);
  it("top three only, more higher up", () => {
    expect(prizeFor(0, 4, ladder)).toBeNull();
    expect(prizeFor(0, 1, ladder)!.gems).toBe(100);
    expect(prizeFor(2, 1, ladder)!.gems).toBeGreaterThan(prizeFor(0, 1, ladder)!.gems);
    expect(prizeFor(0, 2, ladder)!.gems).toBeLessThan(prizeFor(0, 1, ladder)!.gems);
  });
  it("Diamond first place is the big one", () => {
    const first = prizeFor(DIAMOND, 1, ladder)!;
    expect(first.gems).toBe(500);
    expect(first.items).toContain("title-diamond");
    expect(first.items).toContain("frame-crown");
    expect(prizeFor(DIAMOND, 2, ladder)!.gems).toBe(250);
  });
  it("comes with the settled week only when you earned XP", () => {
    expect(settleWeek({ tier: 0, xp: 40 }, group(9), "u1", ladder).last.prize?.gems).toBe(100);
    expect(settleWeek({ tier: 0, xp: 0 }, group(9), "u1", ladder).last.prize).toBeNull();
  });
});
