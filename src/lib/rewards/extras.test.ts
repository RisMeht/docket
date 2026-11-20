import { describe, expect, it } from "vitest";
import { BANNERS, NAME_STYLES, PETS, SHOP, itemById } from "./catalog";
import { SEASON, passState, premiumGems, seasonXp } from "./pass";
import { moodFor, stageFor } from "./pets";
import { computeProgress, type RAssignment, type XpEvent } from "./engine";

describe("new kinds", () => {
  it("can draw every banner, name style and companion", () => {
    for (const i of SHOP) {
      if (i.kind === "banner") expect(BANNERS[i.id], i.id).toBeTruthy();
      if (i.kind === "namestyle") expect(NAME_STYLES[i.id], i.id).toBeTruthy();
      if (i.kind === "pet") expect(PETS[i.id], i.id).toBeTruthy();
    }
  });
  it("keeps pass pieces out of the shop", () => {
    for (const i of SHOP.filter((x) => x.pass)) expect(i.price, i.id).toBe(0);
  });
});

describe("Docket Pass", () => {
  const ev = (day: string, xp: number, kind: XpEvent["kind"] = "assignment"): XpEvent => ({ at: `${day}T18:00:00Z`, day, label: "x", xp, kind });
  it("points every reward at something real", () => {
    for (const t of SEASON.tiers) for (const r of [t.free, t.paid]) if (r?.item) expect(itemById(r.item), r.item).toBeTruthy();
  });
  it("pays back more than it costs if you finish it", () => {
    expect(premiumGems()).toBeGreaterThan(SEASON.price);
  });
  it("counts only XP inside the season, without awards", () => {
    expect(seasonXp([ev("2026-11-10", 500), ev("2026-11-20", 100), ev("2026-11-21", 80, "badge"), ev("2027-02-05", 300)])).toBe(100);
  });
  it("moves a tier every 150 XP, with a Guide head start, capped at 30", () => {
    expect(passState([ev("2026-11-20", 320)], null).tier).toBe(2);
    expect(passState([ev("2026-11-20", 320)], "og").tier).toBe(5);
    expect(passState([ev("2026-11-20", 99999)], null).tier).toBe(30);
  });
});

describe("companions", () => {
  it("grow in stages and feel your streak", () => {
    expect(stageFor(0).stage).toBe("egg");
    expect(stageFor(150).stage).toBe("baby");
    expect(stageFor(700).stage).toBe("kid");
    expect(stageFor(5000)).toMatchObject({ stage: "grown", next: null });
    expect([moodFor(0, false), moodFor(3, true), moodFor(3, false)]).toEqual(["sad", "sleepy", "happy"]);
  });
});

describe("Gem Rush", () => {
  const a = (id: string, at: string): RAssignment => ({ id, name: id, dueAt: at, completed: true, completedAt: at, submittedAt: at, points: 10, excused: false, digital: true });
  const base = { tasks: [], timezone: "America/Los_Angeles", now: new Date("2026-11-20T23:00:00Z"), seed: "s" };
  const state = { startedAt: "2026-11-01T00:00:00Z", awarded: [], frozenDays: [] };
  it("doubles gems inside the window as a bonus that leaves level alone", () => {
    const work = [a("one", "2026-11-20T18:30:00Z"), a("two", "2026-11-20T22:00:00Z")];
    const plain = computeProgress({ ...base, assignments: work, state });
    const rushed = computeProgress({ ...base, assignments: work, state: { ...state, boosts: [{ start: "2026-11-20T18:00:00Z", end: "2026-11-20T20:00:00Z" }] } });
    expect(rushed.earned).toBe(plain.earned);
    expect(rushed.level).toBe(plain.level);
    expect(rushed.bonus).toBeGreaterThan(0);
    expect(plain.bonus).toBe(0);
  });
});
