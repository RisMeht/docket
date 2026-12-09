import { describe, expect, it } from "vitest";
import { LEAGUE_V2_WEEK, leagueMoves, leagueZones, levelFor, levelStart, levelStartBefore, levelTier } from "@/lib/rewards/engine";
import { GROUP_SIZE_V2, groupSizeFor, settleWeek, sortForGrouping } from "@/lib/rewards/league-rules";
import { FOCUS_DAILY_MAX, FOCUS_REQUEST_MAX, capFocus } from "@/lib/rewards/focus-cap";
import { activeSeconds, tickActive } from "@/components/task/focus-timer";
import { xpSources } from "@/lib/rewards/xp-sources";

const group = (xps: number[]) => xps.map((xp, i) => ({ userId: `u${i}`, xp }));

describe("levels (migration)", () => {
  it("never asks more XP for a level than before, so nobody drops a level", () => {
    for (let l = 1; l <= 200; l++) expect(levelStart(l)).toBeLessThanOrEqual(levelStartBefore(l));
  });
  it("keeps the curve rising and capped", () => {
    for (let l = 2; l <= 200; l++) {
      const cost = levelStart(l + 1) - levelStart(l);
      expect(cost).toBeGreaterThan(0);
      expect(cost).toBeLessThanOrEqual(600);
    }
  });
  it("levelFor agrees with levelStart and tiers have names", () => {
    for (const l of [1, 2, 7, 25, 60]) expect(levelFor(levelStart(l))).toBe(l);
    expect(levelTier(1).name).toBeTruthy();
    expect(levelTier(1).next?.from).toBeGreaterThan(1);
  });
});

describe("league v2 moves and zones", () => {
  it("uses groups of 20 with top 5 up and bottom 5 down from the v2 week", () => {
    expect(groupSizeFor(LEAGUE_V2_WEEK)).toBe(GROUP_SIZE_V2);
    expect(leagueMoves(20, 3, undefined, LEAGUE_V2_WEEK)).toEqual({ up: 5, down: 5 });
    expect(leagueMoves(6, 3, undefined, LEAGUE_V2_WEEK).down).toBe(0);
    expect(leagueMoves(20, 9, undefined, LEAGUE_V2_WEEK).up).toBe(0);
    expect(leagueMoves(20, 0, undefined, LEAGUE_V2_WEEK).down).toBe(0);
  });
  it("shares ranks for ties and moves everyone tied at the promotion line up", () => {
    const z = leagueZones(group([90, 80, 70, 60, 50, 50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4]), 5, 5);
    expect(z.get("u4")).toEqual({ rank: 5, zone: "up" });
    expect(z.get("u5")).toEqual({ rank: 5, zone: "up" });
    expect(z.get("u6")?.zone).toBe("stay");
  });
  it("never drops by a coin flip when a tie straddles the drop line", () => {
    // bottom 2 drop; three are tied at 5 for the last spots
    const z = leagueZones(group([50, 40, 30, 5, 5, 5]), 1, 2);
    expect(["u3", "u4", "u5"].map((u) => z.get(u)?.zone)).toEqual(["stay", "stay", "stay"]);
  });
  it("zero XP never promotes and always sits in the drop zone", () => {
    const z = leagueZones(group([0, 0, 0, 0, 0, 0, 0, 0]), 2, 2);
    for (const v of z.values()) expect(v.zone).toBe("down");
    const solo = leagueZones(group([0, 0]), 1, 0);
    for (const v of solo.values()) expect(v.zone).toBe("stay");
  });
  it("settles a v2 week: top promotes, bottom demotes, ties share the place", () => {
    const g = group([100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1]);
    const top = settleWeek({ tier: 3, xp: 100, week: LEAGUE_V2_WEEK }, g, "u0");
    expect(top.tier).toBe(4);
    expect(top.last.result).toBe("promoted");
    const low = settleWeek({ tier: 3, xp: 1, week: LEAGUE_V2_WEEK }, g, "u19");
    expect(low.tier).toBe(2);
    expect(low.last.rank).toBe(19);
    const mid = settleWeek({ tier: 3, xp: 30, week: LEAGUE_V2_WEEK }, g, "u7");
    expect(mid.last.result).toBe("stayed");
  });
  it("groups similar activity together and leaves the order stable", () => {
    const s = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    const order = sortForGrouping(s, new Map([["c", 300], ["a", 10], ["d", 300]])).map((x) => x.id);
    expect(order).toEqual(["c", "d", "a", "b"]);
  });
});

describe("honest focus", () => {
  const start = 1_000_000;
  it("counts active time only, at most one tick gap at a time", () => {
    let f: Parameters<typeof tickActive>[0] = { taskId: "t", startedAt: start, activeMs: 0, lastTick: start };
    f = tickActive(f, start + 5_000, true);
    f = tickActive(f, start + 10_000, true);
    expect(f.activeMs).toBe(10_000);
    f = tickActive(f, start + 15_000, false); // idle or background
    expect(f.activeMs).toBe(10_000);
    f = tickActive(f, start + 3_600_000, true); // laptop asleep for an hour
    expect(f.activeMs).toBe(25_000);
  });
  it("reads whole active seconds (and nothing live without a visible tab)", () => {
    expect(activeSeconds({ taskId: "t", startedAt: start, activeMs: 61_500, lastTick: start + 90_000 }, start + 100_000)).toBe(61);
  });
  it("caps focus per request and per day, and prunes old days", () => {
    expect(capFocus({}, "2026-12-14", 500).allowed).toBe(FOCUS_REQUEST_MAX);
    const a = capFocus({}, "2026-12-14", 100);
    const b = capFocus(a.log, "2026-12-14", 100);
    expect(b.allowed).toBe(FOCUS_DAILY_MAX - 100);
    expect(capFocus(b.log, "2026-12-14", 30).allowed).toBe(0);
    expect(capFocus(b.log, "2026-12-15", 30).allowed).toBe(30);
    const old: Record<string, number> = {};
    for (let d = 1; d <= 30; d++) old[`2026-11-${String(d).padStart(2, "0")}`] = 10;
    expect(Object.keys(capFocus(old, "2026-12-14", 5).log)).toHaveLength(14);
  });
});

describe("XP sources card", () => {
  it("lists every source with a cap", () => {
    const s = xpSources();
    expect(s.map((x) => x.id)).toEqual(["assignment", "task", "focus", "quest", "streak", "day", "week"]);
    for (const x of s) expect(x.cap).toMatch(/\d/);
  });
});
