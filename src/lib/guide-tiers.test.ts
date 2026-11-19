import { describe, expect, it } from "vitest";
import { milestonesFor, missionsFor, pathFor, seasonAt, standingFor, streakBoost, tierRank } from "./guide-tiers";

describe("pathFor", () => {
  it("points brand new students at Rising", () => {
    const p = pathFor(null, { age: 10, days: 6, recent: 6 })!;
    expect(p.to).toBe("rising");
    expect(p.ready).toBe(true);
  });
  it("points older students and Rising Guides at Guide", () => {
    expect(pathFor(null, { age: 60, days: 3, recent: 1 })!.to).toBe("guide");
    const p = pathFor("rising", { age: 22, days: 12, recent: 3 })!;
    expect(p.to).toBe("guide");
    expect(p.ready).toBe(false);
  });
  it("points Guides at OG and stops at OG", () => {
    expect(pathFor("guide", { age: 90, days: 60, recent: 12, invites: 3, chests: 8 })).toMatchObject({ to: "og", ready: true });
    // Days alone aren't enough for OG: it takes friends and a run of chests too.
    expect(pathFor("guide", { age: 90, days: 60, recent: 12, invites: 0, chests: 2 })).toMatchObject({ to: "og", ready: false });
    expect(pathFor("og", { age: 90, days: 40, recent: 9 })).toBeNull();
  });
  it("asks for a friend who went all in before Guide", () => {
    expect(pathFor("rising", { age: 40, days: 30, recent: 10, invites: 0 })!.ready).toBe(false);
    expect(pathFor("rising", { age: 40, days: 30, recent: 10, invites: 1 })!.ready).toBe(true);
  });
});

describe("missionsFor", () => {
  const base = { activeThisWeek: 0, kudosThisWeek: 0, ideaThisWeek: false, votedThisWeek: false, pollOpen: false };
  it("asks Rising Guides for 2 kudos and an idea", () => {
    const m = missionsFor("rising", base);
    expect(m.map((x) => x.need)).toEqual([4, 2, 1]);
    expect(m[2].title).toBe("Make Docket better");
  });
  it("asks Guides to vote when a Council vote is open", () => {
    const m = missionsFor("guide", { ...base, pollOpen: true, votedThisWeek: true, activeThisWeek: 9, kudosThisWeek: 3 });
    expect(m[2].title).toBe("Have your say");
    expect(m.every((x) => x.have >= x.need)).toBe(true);
    expect(m[0].have).toBe(4);
  });
});

describe("milestonesFor", () => {
  it("tracks progress", () => {
    const m = milestonesFor({ kudosGiven: 3, ideas: 0, fixed: 0, chests: 0, weeksAsGuide: 1, nominated: 0 });
    expect(m.find((x) => x.id === "kudos-1")!.have).toBeGreaterThanOrEqual(1);
    expect(m.find((x) => x.id === "idea-1")!.have).toBe(0);
  });
});

it("ranks tiers", () => {
  expect(tierRank(null)).toBe(0);
  expect(tierRank("og")).toBeGreaterThan(tierRank("guide"));
});

describe("chest streaks, standing and seasons", () => {
  it("grows the chest with the streak, up to double", () => {
    expect([1, 2, 3, 4, 7, 8, 20].map(streakBoost)).toEqual([1, 1.25, 1.25, 1.5, 1.5, 2, 2]);
  });
  it("warns after a missed week and flags after three", () => {
    expect([0, 1, 2, 3, 6].map(standingFor)).toEqual(["good", "good", "warning", "at-risk", "at-risk"]);
  });
  it("knows which season it is", () => {
    expect(seasonAt(new Date("2026-11-19T12:00:00Z"))?.key).toBe("2026-fall");
    expect(seasonAt(new Date("2027-03-01T12:00:00Z"))?.key).toBe("2027-spring");
    expect(seasonAt(new Date("2030-03-01T12:00:00Z"))).toBeNull();
  });
});
