import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import type { EventQuest, XpEvent } from "@/lib/rewards/engine";
import { questsForDay } from "@/lib/rewards/engine";
import { HOLIDAY } from "@/lib/rewards/holiday";
import { SHOP, WINTER_ITEMS } from "@/lib/rewards/catalog";
import { shopVisible } from "@/lib/rewards/shop";
import { WINTER, canesForRun, checkRun, convertCanes, nextPlayIn, playsAllowed, playsLeft, recordRun, seasonGems, startWinter, tierOf, winterDay, winterWallet, type WinterPrefs } from "@/lib/rewards/winter";
import { winterAllowed } from "@/lib/rewards/winter-flag";

const ev = (day: string, kind: XpEvent["kind"], label = "x", xp = 10): XpEvent => ({ at: `${day}T20:00:00Z`, day, label, xp, kind });
const quests = (done: number): EventQuest[] => [0, 1, 2].map((i) => ({ id: `q${i}`, title: "q", hint: "", goal: 1, value: i < done ? 1 : 0, done: i < done }));
const fresh = (over: Partial<WinterPrefs> = {}): WinterPrefs => ({ from: "2026-12-09", carry: 0, doorsBefore: [], extraBefore: 0, spent: 0, focus: {}, game: { day: "", used: 0, pending: null, canes: {}, best: 0, week: "", weekBest: 0 }, ...over });
const D = "2026-12-10";

describe("Winter Break canes", () => {
  it("pays for finished work, quests, event quests and focus", () => {
    const events = [ev(D, "assignment"), ev(D, "assignment"), ev(D, "task"), ev(D, "quest", "Quest: Finish 2 things"), ev(D, "badge"), ev(D, "gift")];
    const d = winterDay(D, events, { [D]: quests(2) }, { focus: { [D]: 25 }, game: fresh().game });
    expect(d.assignments).toBe(2 * WINTER.perAssignment);
    expect(d.tasks).toBe(WINTER.perTask);
    expect(d.quests).toBe(WINTER.perQuest);
    expect(d.eventQuests).toBe(2 * WINTER.perEventQuest);
    expect(d.focus).toBe(2);
    expect(d.work).toBe(6 + 2 + 2 + 6 + 2);
  });

  it("adds the all-three bonuses", () => {
    const events = [1, 2, 3].map(() => ev(D, "quest", "Quest: a")).concat(ev(D, "quest", "All three quests"));
    const d = winterDay(D, events, { [D]: quests(3) }, { focus: {}, game: fresh().game });
    expect(d.quests).toBe(3 * WINTER.perQuest + WINTER.allQuests);
    expect(d.eventQuests).toBe(3 * WINTER.perEventQuest + WINTER.allEventQuests);
  });

  it("caps work at the daily cap and the game on top, focus at its own cap", () => {
    const events = Array.from({ length: 30 }, () => ev(D, "assignment"));
    const d = winterDay(D, events, {}, { focus: { [D]: 600 }, game: { ...fresh().game, canes: { [D]: 99 } } });
    expect(d.focus).toBe(WINTER.focusCap);
    expect(d.work).toBe(WINTER.workCap);
    expect(d.game).toBe(WINTER.gameCap);
    expect(d.total).toBe(WINTER.workCap + WINTER.gameCap);
    // Gift Rush is at most a quarter of the best possible day.
    expect(WINTER.gameCap / (WINTER.workCap + WINTER.gameCap)).toBeLessThanOrEqual(0.25);
  });

  it("ignores undone work (xp 0) and days before the event reached you", () => {
    const events = [ev("2026-12-08", "assignment"), ev(D, "assignment", "x", 0)];
    const w = winterWallet(events, {}, D, fresh(), undefined);
    expect(w.earned).toBe(0);
  });

  it("counts advent doors and given canes only from after the switch, and subtracts what's spent", () => {
    const w = winterWallet([ev(D, "assignment")], {}, D, fresh({ doorsBefore: [1, 2], extraBefore: 5, spent: 2 }), { spent: 0, advent: [1, 2, 9, 10], extra: 8 });
    expect(w.advent).toBe(10 + 15);
    expect(w.earned).toBe(WINTER.perAssignment + 25 + 3);
    expect(w.balance).toBe(w.earned - 2);
  });

  it("starts by freezing the old canes as gems, so nobody loses anything", () => {
    const events = [ev("2026-12-02", "assignment", "x", 40), ev("2026-12-09", "assignment", "x", 40)];
    const w = startWinter(events, "2026-12-09", { spent: 0, advent: [1], extra: 0 });
    // Dec 2: 5 + 4 canes; door 1: 15 canes. Dec 9 itself counts in the new wallet.
    expect(w.carry).toBe((9 + 15) * HOLIDAY.rate);
    expect(w.doorsBefore).toEqual([1]);
    expect(w.from).toBe("2026-12-09");
  });
});

describe("end of the event", () => {
  const w = fresh({ carry: 100, spent: 0 });
  const events = [ev(D, "assignment"), ev(D, "task")];
  it("keeps canes apart from gems while it's on", () => {
    expect(seasonGems(events, {}, "2026-12-20", undefined, w)).toBe(100);
  });
  it("turns leftover canes into gems after Jan 4", () => {
    const left = winterWallet(events, {}, "2027-01-05", w, undefined).balance;
    expect(left).toBe(5);
    expect(seasonGems(events, {}, "2027-01-05", undefined, w)).toBe(100 + convertCanes(5));
    expect(convertCanes(5)).toBe(5 * WINTER.rate);
  });
  it("stops counting new days after Jan 4", () => {
    const late = [ev("2027-01-06", "assignment")];
    expect(winterWallet(late, {}, "2027-01-07", w, undefined).earned).toBe(0);
  });
});

describe("Gift Rush plays", () => {
  it("gives one free play, one more per 2 things finished, at most 4", () => {
    expect(playsAllowed(0)).toBe(1);
    expect(playsAllowed(1)).toBe(1);
    expect(playsAllowed(2)).toBe(2);
    expect(playsAllowed(5)).toBe(3);
    expect(playsAllowed(40)).toBe(4);
    expect(nextPlayIn(3)).toBe(1);
    expect(nextPlayIn(6)).toBeNull();
  });
  it("counts plays used today and resets tomorrow", () => {
    const g = { ...fresh().game, day: D, used: 2 };
    expect(playsLeft(g, D, 2)).toBe(0);
    expect(playsLeft(g, D, 4)).toBe(1);
    expect(playsLeft(g, "2026-12-11", 0)).toBe(1);
  });
  it("pays a few canes per run, never past the daily game cap", () => {
    expect(canesForRun(299, 0)).toBe(0);
    expect(canesForRun(900, 0)).toBe(3);
    expect(canesForRun(3500, 0)).toBe(WINTER.game.runCap);
    expect(canesForRun(3500, 8)).toBe(2);
    expect(canesForRun(3500, WINTER.gameCap)).toBe(0);
  });
  it("records best and this week's best, and clears the run", () => {
    const g0 = { ...fresh().game, pending: { id: "a", at: "" }, best: 500, week: "2026-12-07", weekBest: 700 };
    const { game, canes } = recordRun(g0, D, 600);
    expect(canes).toBe(2);
    expect(game.pending).toBeNull();
    expect(game.best).toBe(600);
    expect(game.weekBest).toBe(700);
    expect(recordRun(g0, "2026-12-15", 300).game.weekBest).toBe(300);
  });
});

describe("Gift Rush score checks", () => {
  const at = "2026-12-10T20:00:00.000Z";
  const after = (s: number) => new Date(Date.parse(at) + s * 1000);
  const ok = { score: 1200, caught: 40, coal: 2, maxCombo: 18 };
  it("accepts a plausible run", () => {
    expect(checkRun(ok, at, after(33))).toBeNull();
  });
  it("rejects runs that are too fast or too slow", () => {
    expect(checkRun(ok, at, after(10))).toMatch(/short/);
    expect(checkRun(ok, at, after(60 * 11))).toMatch(/timed out/);
  });
  it("rejects impossible scores from devtools", () => {
    expect(checkRun({ ...ok, score: 999_999 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, caught: 500 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 1203 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 3000, caught: 10 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 100, caught: 40 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, maxCombo: 41 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: -10 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 12.5 }, at, after(33))).not.toBeNull();
  });
});

describe("event quests and the shop", () => {
  it("never repeat the day's own quests and always fill three", () => {
    const reality = { openDueToday: 0, openDueLater: 0, openOther: 0, openTasks: 0, addedToday: 0, hour: 21, minutesLeft: 60 };
    const daily = questsForDay(D, "seed", reality).map((r) => r.q.id);
    const ev3 = questsForDay(D, "seed:winter", reality, [], daily);
    expect(ev3).toHaveLength(3);
    for (const q of ev3) expect(daily).not.toContain(q.q.id);
    expect(new Set(ev3.map((q) => q.q.id)).size).toBe(3);
  });
  it("prices every event piece in canes only, in three tiers, and keeps them out of the gem shop", () => {
    expect(WINTER_ITEMS.length).toBeGreaterThanOrEqual(12);
    for (const i of WINTER_ITEMS) {
      const live = SHOP.find((s) => s.id === i.id)!;
      expect(live.price).toBe(0);
      expect(live.wb).toBeGreaterThan(0);
      expect(shopVisible(live)).toBe(false);
    }
    const tiers = new Set(WINTER_ITEMS.map((i) => tierOf(i.wb!)));
    expect(tiers).toEqual(new Set(["treat", "gift", "goal"]));
    expect(WINTER_ITEMS.some((i) => i.id === "title-wb26" && i.name === "Winter Break 2026")).toBe(true);
  });
  it("is on for the test site and the owner, off for others until the flag says so", () => {
    const off = { everyone: false, emails: [] };
    expect(winterAllowed(off, ["kid@school.org"], "docketplanner.me")).toBe(false);
    expect(winterAllowed(off, ["kid@school.org"], "test.docketplanner.me")).toBe(true);
    expect(winterAllowed(off, ["rismeht@nuevaschool.org"], "docketplanner.me")).toBe(true);
    expect(winterAllowed({ everyone: false, emails: ["kid@school.org"] }, ["Kid@School.org"], "docketplanner.me")).toBe(true);
    expect(winterAllowed({ everyone: true, emails: [] }, ["kid@school.org"], "docketplanner.me")).toBe(true);
  });
});
