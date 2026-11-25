import { describe, expect, it } from "vitest";
import { cleanVotes, emptyContest, prizes, tally, themeFor, THEMES } from "@/lib/rewards/style-contest";
import { DEFAULT_AVATAR } from "@/lib/rewards/avatar";
import { RACE, racePayout, raceStatus } from "@/lib/friends-rules";

const entry = (name: string, at: string) => ({ name, avatar: DEFAULT_AVATAR, at });

describe("style contest", () => {
  it("has a steady theme per week", () => {
    expect(themeFor("2026-11-23")).toEqual(themeFor("2026-11-23"));
    expect(THEMES).toContainEqual(themeFor("2026-11-30"));
  });
  it("counts votes, ignores self-votes and breaks ties by entry time", () => {
    const c = { ...emptyContest("w"), entries: { a: entry("A", "1"), b: entry("B", "2"), c: entry("C", "3") }, votes: { a: ["a", "b"], c: ["b", "a"], b: ["c"] } };
    const t = tally(c);
    expect(t.map((x) => [x.userId, x.votes])).toEqual([["b", 2], ["a", 1], ["c", 1]]);
    expect(prizes(c)).toEqual([{ userId: "b", place: 1, gems: 150 }, { userId: "a", place: 2, gems: 100 }, { userId: "c", place: 3, gems: 60 }]);
  });
  it("cleans votes", () => {
    const c = { ...emptyContest("w"), entries: { a: entry("A", "1"), b: entry("B", "2"), c: entry("C", "3"), d: entry("D", "4"), e: entry("E", "5") } };
    expect(cleanVotes(c, "a", ["a", "b", "b", "zz", "c", "d", "e"])).toEqual(["b", "c", "d"]);
  });
  it("pays nobody in a contest of one, or without votes", () => {
    expect(prizes({ ...emptyContest("w"), entries: { a: entry("A", "1") }, votes: { b: ["a"] } })).toEqual([]);
    expect(prizes({ ...emptyContest("w"), entries: { a: entry("A", "1"), b: entry("B", "2") }, votes: {} })).toEqual([]);
  });
});

const ev = (at: string) => ({ at, kind: "task", xp: 6 });
describe("friend races", () => {
  const race = { from: "a", goal: 3, at: "2026-11-20T00:00:00.000Z", start: "2026-11-20T10:00:00.000Z", end: "2026-11-23T10:00:00.000Z" };
  it("waits for an answer, then expires", () => {
    const inv = { from: "a", goal: 3, at: "2026-11-20T00:00:00.000Z" };
    expect(raceStatus(inv, { id: "a", events: [] }, { id: "b", events: [] }, "2026-11-21T00:00:00.000Z").phase).toBe("invite");
    expect(raceStatus(inv, { id: "a", events: [] }, { id: "b", events: [] }, "2026-11-22T01:00:00.000Z").phase).toBe("expired");
  });
  it("the first to the goal wins, even if the other finishes more later", () => {
    const a = { id: "a", events: [ev("2026-11-20T11:00:00.000Z"), ev("2026-11-20T12:00:00.000Z"), ev("2026-11-21T09:00:00.000Z")] };
    const b = { id: "b", events: [ev("2026-11-20T11:00:00.000Z"), ev("2026-11-20T11:30:00.000Z"), ev("2026-11-21T10:00:00.000Z"), ev("2026-11-21T11:00:00.000Z")] };
    const s = raceStatus(race, a, b, "2026-11-22T00:00:00.000Z");
    expect(s).toMatchObject({ phase: "done", winner: "a" });
  });
  it("is still on before anyone reaches the goal, and ignores work from before it started", () => {
    const a = { id: "a", events: [ev("2026-11-19T11:00:00.000Z"), ev("2026-11-20T11:00:00.000Z")] };
    const s = raceStatus(race, a, { id: "b", events: [] }, "2026-11-21T00:00:00.000Z");
    expect(s).toMatchObject({ phase: "on", counts: { a: 1, b: 0 } });
  });
  it("at the deadline, more done wins; equal is a tie", () => {
    const a = { id: "a", events: [ev("2026-11-20T11:00:00.000Z")] };
    const b = { id: "b", events: [ev("2026-11-20T12:00:00.000Z")] };
    expect(raceStatus(race, a, b, "2026-11-24T00:00:00.000Z")).toMatchObject({ phase: "done", winner: null });
    expect(racePayout(null, { a: 1, b: 1 })).toEqual({ a: RACE.tie, b: RACE.tie });
    expect(racePayout("a", { a: 3, b: 0 })).toEqual({ a: RACE.win, b: 0 });
  });
});
