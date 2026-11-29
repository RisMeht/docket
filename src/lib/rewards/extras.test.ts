import { describe, expect, it } from "vitest";
import { BANNERS, NAME_STYLES, PETS, SHOP, itemById } from "./catalog";
import { SEASON, passState, premiumGems, seasonXp } from "./pass";
import { PERKS_FROM, companionGems, logPet, moodFor, perkFor, perkLine, petWindows, stageFor } from "./pets";
import { buddyLine, perkNudge } from "./buddy";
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

describe("companion perks", () => {
  const ev = (at: string, xp: number, extra: Partial<XpEvent> = {}): XpEvent => ({ at, day: at.slice(0, 10), label: "x", xp, kind: "assignment", ...extra });
  const grown = { adopted: { "pet-owl": 0, "pet-sprout": 0, "pet-fox": 0, "pet-mochi": 0, "pet-dragon": 0 }, earned: 5000, today: "2026-12-02" };
  it("has a perk for every companion", () => {
    for (const id of Object.keys(PETS)) expect(perkFor(id), id).toBeTruthy();
  });
  it("pays nothing while it's still an egg", () => {
    const g = companionGems([ev("2026-12-02T10:00:00Z", 40)], { equipped: "pet-sprout", adopted: { "pet-sprout": 4990 }, earned: 5000, today: "2026-12-02" });
    expect(g.total).toBe(0);
    expect(perkLine("pet-sprout", "egg")).toMatch(/^Hatches into Green thumb/);
  });
  it("pays each species its own way, stronger when grown", () => {
    const work = [ev("2026-12-02T15:00:00Z", 40, { hour: 9, early: true }), ev("2026-12-02T23:00:00Z", 40, { hour: 20 })];
    const gems = (id: string) => companionGems(work, { ...grown, equipped: id }).total;
    expect(gems("pet-sprout")).toBe(6);
    expect(gems("pet-mochi")).toBe(12);
    expect(gems("pet-owl")).toBe(20);
    expect(gems("pet-fox")).toBe(24);
    expect(gems("pet-dragon")).toBe(16);
    const young = companionGems(work, { equipped: "pet-dragon", adopted: { "pet-dragon": 4850 }, earned: 5000, today: "2026-12-02" }).total;
    expect(young).toBe(8);
  });
  it("caps each day and ignores awards", () => {
    const lots = Array.from({ length: 20 }, (_, n) => ev(`2026-12-02T1${n % 10}:0${n % 6}:00Z`, 10));
    expect(companionGems([...lots, ev("2026-12-02T12:00:00Z", 500, { kind: "badge" })], { ...grown, equipped: "pet-sprout" }).total).toBe(15);
  });
  it("only pays while the companion is out", () => {
    const log = logPet(logPet(undefined, null, "pet-sprout", "2026-12-02T12:00:00Z"), "pet-sprout", null, "2026-12-02T18:00:00Z");
    const work = [ev("2026-12-02T11:00:00Z", 10), ev("2026-12-02T13:00:00Z", 10), ev("2026-12-02T19:00:00Z", 10)];
    expect(companionGems(work, { ...grown, log, equipped: null }).total).toBe(3);
    expect(petWindows(undefined, "pet-owl")[0].from).toBe(Date.parse(PERKS_FROM));
    expect(logPet(undefined, "pet-owl", "pet-fox", "2026-12-03T00:00:00Z")).toEqual([{ id: "pet-owl", at: PERKS_FROM }, { id: "pet-fox", at: "2026-12-03T00:00:00Z" }]);
  });
  it("counts today and this week", () => {
    const g = companionGems([ev("2026-11-30T15:00:00Z", 10), ev("2026-12-02T15:00:00Z", 10), ev("2026-11-29T15:00:00Z", 10)], { ...grown, equipped: "pet-sprout" });
    expect(g).toEqual({ total: 9, today: 3, week: 6 });
  });
});

describe("companion tips", () => {
  const base = { name: "Hoot", species: "owl" as const, stage: "grown" as const, perk: "+50% after 6 PM", toHatch: 0, streak: 4, streakAtRisk: false, todayDone: 1, dueToday: 0, missing: 0, hour: 10, next: { title: "Essay", days: 3, when: "Friday", assignment: true } };
  it("guards the streak first", () => {
    expect(buddyLine({ ...base, streakAtRisk: true }).text).toMatch(/4 day streak needs one thing today\. Essay/);
  });
  it("points at the perk", () => {
    expect(buddyLine({ ...base, hour: 21 }).text).toMatch(/night owl time.*\+50% gems/);
    expect(buddyLine({ ...base, species: "fox", perk: "+60% early work" }).text).toBe("Essay is due Friday. Turn it in a day early and I add +60% gems.");
    expect(buddyLine({ ...base, species: "mochi", perk: "+12 first thing", todayDone: 0 }).text).toMatch(/^Your first thing today pays \+12 gems/);
  });
  it("talks about hatching while it's an egg", () => {
    expect(buddyLine({ ...base, stage: "egg", toHatch: 60 }).text).toMatch(/^Still in my shell\. 60 more XP/);
  });
});

describe("companion nudge under What's next", () => {
  const base = { species: "fox" as const, stage: "kid" as const, perk: "+40% early work", toHatch: 0, streak: 3, streakAtRisk: false, todayDone: 1, hour: 14, pick: { assignment: true, days: 2 } };
  it("puts a streak at risk first", () => {
    expect(perkNudge({ ...base, streakAtRisk: true })).toBe("Your 3 day streak needs one thing today.");
  });
  it("speaks to its perk", () => {
    expect(perkNudge(base)).toBe("Turn it in a day early and I add +40% gems.");
    expect(perkNudge({ ...base, species: "owl", perk: "+35% after 6 PM", hour: 20 })).toMatch(/^Night owl time: \+35% gems/);
    expect(perkNudge({ ...base, species: "sprout", perk: "+1 per thing" })).toBe("+1 gem for every thing you finish.");
    expect(perkNudge({ ...base, species: "mochi", perk: "+8 first thing", todayDone: 0 })).toBe("Your first thing today pays +8 gems.");
  });
  it("counts down to hatching for an egg", () => {
    expect(perkNudge({ ...base, stage: "egg", toHatch: 1200 })).toBe("1,200 XP until I hatch.");
  });
});
