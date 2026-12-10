import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import type { EventQuest, XpEvent } from "@/lib/rewards/engine";
import { questsForDay } from "@/lib/rewards/engine";
import { HOLIDAY, holidayGems } from "@/lib/rewards/holiday";
import { HOLIDAY_DROPS, HOLIDAY_EVENT_ITEMS, PRICE_TIERS, SHOP, availability, forSale, liveHolidayDrop, weeklyDrop } from "@/lib/rewards/catalog";
import { shopVisible } from "@/lib/rewards/shop";
import { EMPTY_GAME, HOLIDAY_EVENT, eventDay, eventExtraGems, gemsForRun, nextPlayIn, playsAllowed, playsLeft, recordRun, seasonGems, startEvent, checkRun, type HolidayEventPrefs } from "@/lib/rewards/holiday-event";
import { eventAllowed } from "@/lib/rewards/holiday-event-flag";

const ev = (day: string, kind: XpEvent["kind"], label = "x", xp = 10): XpEvent => ({ at: `${day}T20:00:00Z`, day, label, xp, kind });
const quests = (done: number): EventQuest[] => [0, 1, 2].map((i) => ({ id: `q${i}`, title: "q", hint: "", goal: 1, value: i < done ? 1 : 0, done: i < done }));
const fresh = (over: Partial<HolidayEventPrefs> = {}): HolidayEventPrefs => ({ ...startEvent("2026-12-09"), ...over });
const D = "2026-12-10";
const E = HOLIDAY_EVENT;

describe("one currency: holiday gems", () => {
  it("pays event quests in gems, with the all-three bonus", () => {
    const d2 = eventDay(D, [], { [D]: quests(2) }, fresh(), undefined);
    expect(d2.quests).toBe(2 * E.perEventQuest);
    const d3 = eventDay(D, [], { [D]: quests(3) }, fresh(), undefined);
    expect(d3.quests).toBe(3 * E.perEventQuest + E.allEventQuests);
  });

  it("counts the holiday bonus for finished work as gems, capped like before", () => {
    const events = Array.from({ length: 40 }, () => ev(D, "assignment", "x", 30));
    const d = eventDay(D, events, {}, fresh(), undefined);
    expect(d.bonus).toBe(E.bonusCap);
    expect(d.bonus % HOLIDAY.rate).toBe(0);
    expect(d.total).toBe(d.bonus + d.quests + d.game);
  });

  it("adds event gems on top of the holiday bonus, and nothing for accounts outside the event", () => {
    const events = [ev(D, "assignment")];
    const eq = { [D]: quests(3) };
    const base = holidayGems(events, D, undefined);
    expect(seasonGems(events, eq, D, undefined, undefined)).toBe(base);
    const w = fresh({ game: { ...EMPTY_GAME, gems: { [D]: 12 } } });
    expect(seasonGems(events, eq, D, undefined, w)).toBe(base + 3 * E.perEventQuest + E.allEventQuests + 12);
  });

  it("ignores days before the event reached the account and stops after Jan 4", () => {
    const w = fresh({ from: D });
    expect(eventExtraGems({ "2026-12-09": quests(3) }, D, w)).toBe(0);
    expect(eventExtraGems({ "2027-01-06": quests(3) }, "2027-01-08", w)).toBe(0);
  });

  it("keeps what the first version paid and spent worth the same", () => {
    const w = fresh({ spent: 40, game: { ...EMPTY_GAME, canes: { [D]: 5 } } });
    // 5 old canes = 20 gems; 40 canes spent in the old shop = 80 gems.
    expect(eventExtraGems({}, D, w)).toBe(20 - 80);
  });
});

describe("Gift Rush plays", () => {
  it("gives one free play, one more per 2 things finished, at most 4", () => {
    expect(playsAllowed(0)).toBe(1);
    expect(playsAllowed(2)).toBe(2);
    expect(playsAllowed(5)).toBe(3);
    expect(playsAllowed(30)).toBe(E.game.maxPlays);
    expect(nextPlayIn(3)).toBe(1);
    expect(nextPlayIn(6)).toBeNull();
  });

  it("counts plays used today and resets tomorrow", () => {
    const g = { ...EMPTY_GAME, day: D, used: 2 };
    expect(playsLeft(g, D, 2)).toBe(0);
    expect(playsLeft(g, "2026-12-11", 2)).toBe(2);
  });

  it("pays gems per run, never past the daily Gift Rush cap", () => {
    expect(gemsForRun(0, 0)).toBe(0);
    expect(gemsForRun(E.game.scorePerGem * 5 + 10, 0)).toBe(5);
    expect(gemsForRun(99_999, 0)).toBe(E.game.runCap);
    expect(gemsForRun(99_999, E.gameCap - 3)).toBe(3);
    expect(gemsForRun(99_999, E.gameCap)).toBe(0);
  });

  it("keeps Gift Rush under a fifth of the best event day", () => {
    const best = E.bonusCap + 3 * E.perEventQuest + E.allEventQuests + E.gameCap;
    expect(E.gameCap / best).toBeLessThanOrEqual(0.25);
  });

  it("records gems, best and this week's best, and clears the run", () => {
    const g0 = { ...EMPTY_GAME, day: D, used: 1, pending: { id: "a", at: "x" } };
    const a = recordRun(g0, D, 1200);
    expect(a.gems).toBe(E.game.runCap);
    expect(a.game.pending).toBeNull();
    expect(a.game.best).toBe(1200);
    expect(a.game.weekBest).toBe(1200);
    const b = recordRun(a.game, D, 600);
    expect(b.game.gems![D]).toBe(Math.min(E.gameCap, a.gems + b.gems));
    expect(b.game.best).toBe(1200);
    const nextWeek = recordRun(b.game, "2026-12-14", 300);
    expect(nextWeek.game.weekBest).toBe(300);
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
    expect(checkRun({ ...ok, score: 1202 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 3000, caught: 10 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 100, caught: 40 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, maxCombo: 41 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: -10 }, at, after(33))).not.toBeNull();
    expect(checkRun({ ...ok, score: 12.5 }, at, after(33))).not.toBeNull();
  });
});

describe("event quests, drops and the shop", () => {
  it("never repeat the day's own quests and always fill three", () => {
    const reality = { openDueToday: 0, openDueLater: 0, openOther: 0, openTasks: 0, addedToday: 0, hour: 21, minutesLeft: 60 };
    const daily = questsForDay(D, "seed", reality).map((r) => r.q.id);
    const ev3 = questsForDay(D, "seed:winter", reality, [], daily);
    expect(ev3).toHaveLength(3);
    for (const q of ev3) expect(daily).not.toContain(q.q.id);
    expect(new Set(ev3.map((q) => q.q.id)).size).toBe(3);
  });
  it("drops 4 new pieces every Monday, each sold for one week only", () => {
    expect(HOLIDAY_DROPS).toHaveLength(4);
    for (const d of HOLIDAY_DROPS) {
      expect(new Date(`${d.starts}T12:00:00Z`).getUTCDay()).toBe(1);
      const items = HOLIDAY_EVENT_ITEMS.filter((i) => i.week === d.week);
      expect(items).toHaveLength(4);
      const live = SHOP.find((s) => s.id === items[0].id)!;
      const inside = new Date(`${d.starts}T20:00:00Z`).getTime();
      const after = new Date(`${d.ends}T09:00:00Z`).getTime();
      expect(availability(live, d.starts, { now: inside }).ok).toBe(true);
      expect(availability(live, d.ends, { now: after }).ok).toBe(false);
    }
    expect(liveHolidayDrop(new Date("2026-12-10T20:00:00Z").getTime())?.id).toBe("first-snow");
    expect(liveHolidayDrop(new Date("2026-12-16T20:00:00Z").getTime())?.id).toBe("fireside");
  });

  it("prices every event piece in gems, keeps them out of the shared Shop, and never in the weekly drop", () => {
    const sold = HOLIDAY_EVENT_ITEMS.filter((i) => !i.hidden);
    expect(sold.length).toBeGreaterThanOrEqual(24);
    for (const i of sold) {
      const live = SHOP.find((s) => s.id === i.id)!;
      expect(PRICE_TIERS as readonly number[]).toContain(live.price);
      expect(forSale(live)).toBe(true);
      expect(shopVisible(live)).toBe(false);
    }
    for (const day of ["2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]) {
      expect(weeklyDrop(day).items.some((i) => i.event)).toBe(false);
    }
  });

  it("sells profile pictures again", () => {
    const icon = SHOP.find((i) => i.kind === "icon" && i.price > 0 && !i.event)!;
    expect(forSale(icon)).toBe(true);
  });

  it("is on for the test site and the owner, off for others until the flag says so", () => {
    const off = { everyone: false, emails: [] };
    expect(eventAllowed(off, ["kid@school.org"], "docketplanner.me")).toBe(false);
    expect(eventAllowed(off, ["kid@school.org"], "test.docketplanner.me")).toBe(true);
    expect(eventAllowed(off, ["rismeht@nuevaschool.org"], "docketplanner.me")).toBe(true);
    expect(eventAllowed({ everyone: false, emails: ["kid@school.org"] }, ["Kid@School.org"], "docketplanner.me")).toBe(true);
    expect(eventAllowed({ everyone: true, emails: [] }, ["kid@school.org"], "docketplanner.me")).toBe(true);
  });
});
