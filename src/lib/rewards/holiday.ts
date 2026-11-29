/*
 * Holidays on Docket: the season's pure rules (safe on the client, the
 * server and in tests).
 *
 * Candy canes are a holiday-only currency. Like XP they're DERIVED from work
 * you actually finished during the season, so un-checking something takes
 * its canes back. Only what you've spent and the advent doors you opened are
 * stored (in rewards prefs, so no database change).
 *
 *  - Each day of the season you finish something pays 5 canes, plus 1 for
 *    every 10 XP that day (Fair XP already evens out classes), up to 30.
 *  - Advent doors, Dec 1 to 24: a weekday door opens if you finished
 *    something that day; weekend doors are always free. Each pays a little.
 *  - When the season ends (Jan 5), canes stop counting and any you didn't
 *    spend turn into gems, so nothing earned is wasted.
 */
import { DateTime } from "luxon";
import type { XpEvent } from "@/lib/rewards/engine";

export const HOLIDAY = {
  id: "holiday-26",
  name: "Holidays on Docket",
  /** First and last day canes are earned (yyyy-mm-dd, the student's day). */
  starts: "2026-12-01",
  ends: "2027-01-04",
  adventDays: 24,
  /** Gems per leftover cane once the season is over. */
  rate: 4,
  perDay: 5,
  perTenXp: 1,
  dayCap: 30,
} as const;

export type HolidayPrefs = {
  /** Canes spent in the Winter Market. */
  spent: number;
  /** Advent doors opened (1 to 24). */
  advent: number[];
  /** Canes Docket gave you (invites, gifts). */
  extra: number;
  /** Set once the real season has started for this account: anything done
   * in a preview before Dec 1 was cleared at that moment (see seasonFresh). */
  live?: boolean;
};
export const EMPTY_HOLIDAY: HolidayPrefs = { spent: 0, advent: [], extra: 0 };

/**
 * The season's first day for an account: anything from a preview (doors
 * opened, canes spent before Dec 1) is cleared once, so everyone starts the
 * real season fresh. Returns the prefs to save, or null when nothing changes.
 */
export function seasonFresh(h: HolidayPrefs | undefined, today: string): HolidayPrefs | null {
  if (today < HOLIDAY.starts || h?.live) return null;
  return { ...EMPTY_HOLIDAY, extra: h?.extra ?? 0, live: true };
}

/** Is the season on for this day? Before Dec 1 only previews see it. */
export function holidayOn(today: string, preview = false): boolean {
  if (today > HOLIDAY.ends) return false;
  return preview || today >= HOLIDAY.starts;
}
export const holidayOver = (today: string) => today > HOLIDAY.ends;
/** Days left, counting today. */
export const holidayDaysLeft = (today: string) => Math.max(0, Math.round(DateTime.fromISO(HOLIDAY.ends).diff(DateTime.fromISO(today), "days").days) + 1);

/** The first day canes count from: Dec 1, or earlier for a preview so there's
 * something to see on the test site. */
const firstDay = (today: string, preview: boolean) => (preview && today < HOLIDAY.starts ? DateTime.fromISO(today).minus({ days: 6 }).toISODate()! : HOLIDAY.starts);

/** Canes earned from work, by day. */
export function canesFromWork(events: XpEvent[], today: string, preview = false): { total: number; byDay: Record<string, number> } {
  const from = firstDay(today, preview);
  const to = today < HOLIDAY.ends ? today : HOLIDAY.ends;
  const xp: Record<string, number> = {};
  for (const e of events) {
    if (e.day < from || e.day > to || e.xp <= 0) continue;
    // Work only: awards and the welcome gift don't pay canes.
    if (e.kind === "badge" || e.kind === "gift") continue;
    xp[e.day] = (xp[e.day] ?? 0) + e.xp;
  }
  const byDay: Record<string, number> = {};
  let total = 0;
  for (const [day, n] of Object.entries(xp)) {
    const c = Math.min(HOLIDAY.dayCap, HOLIDAY.perDay + Math.floor(n / 10) * HOLIDAY.perTenXp);
    byDay[day] = c;
    total += c;
  }
  return { total, byDay };
}

// ------------------------------------------------------------ advent

export type AdventReward = { canes?: number; gems?: number; item?: string };
/** What's behind each door. Item doors give a piece you can't buy. */
export const ADVENT: Record<number, AdventReward> = {
  1: { canes: 15 }, 2: { canes: 10 }, 3: { gems: 40 }, 4: { canes: 10 }, 5: { item: "icon-advent-star" },
  6: { canes: 15 }, 7: { canes: 10 }, 8: { gems: 50 }, 9: { canes: 10 }, 10: { canes: 15 },
  11: { item: "sound-musicbox" }, 12: { canes: 15 }, 13: { canes: 10 }, 14: { gems: 60 }, 15: { canes: 15 },
  16: { canes: 10 }, 17: { item: "banner-advent" }, 18: { canes: 20 }, 19: { gems: 75 }, 20: { canes: 20 },
  21: { canes: 20 }, 22: { gems: 100 }, 23: { canes: 25 }, 24: { item: "frame-advent", canes: 40 },
};

export type DoorState = "claimed" | "ready" | "missed" | "today" | "locked";

/** Where each door stands. `active` is the set of days you finished something. */
export function adventDoors(today: string, active: Set<string>, claimed: number[], preview = false): { n: number; date: string; state: DoorState; reward: AdventReward }[] {
  // Before Dec 1 every door is shut, preview or not: a preview can peek at
  // what's behind them (the client shows it) but can't claim anything, and
  // claims from an older preview don't count.
  const early = today < HOLIDAY.starts;
  void preview;
  return Array.from({ length: HOLIDAY.adventDays }, (_, i) => {
    const n = i + 1;
    const date = DateTime.fromISO(HOLIDAY.starts).plus({ days: i }).toISODate()!;
    const weekend = DateTime.fromISO(date).weekday >= 6;
    const was = active.has(date);
    const base = today;
    let state: DoorState;
    if (early) state = "locked";
    else if (claimed.includes(n)) state = "claimed";
    else if (date > base) state = "locked";
    else if (weekend || was) state = "ready";
    else if (date === base) state = "today";
    else state = "missed";
    return { n, date, state, reward: ADVENT[n] };
  });
}

/** Canes from opened doors. */
export const adventCanes = (claimed: number[]) => claimed.reduce((s, n) => s + (ADVENT[n]?.canes ?? 0), 0);
/** Gems from opened doors (a bonus on top of what you earn). */
export const adventGems = (claimed: number[]) => claimed.reduce((s, n) => s + (ADVENT[n]?.gems ?? 0), 0);

// ------------------------------------------------------------ wallet

export function canes(events: XpEvent[], today: string, h: HolidayPrefs | undefined, preview = false) {
  const p = h ?? EMPTY_HOLIDAY;
  const work = canesFromWork(events, today, preview);
  const earned = work.total + adventCanes(p.advent) + p.extra;
  const balance = Math.max(0, earned - p.spent);
  return { earned, balance, today: work.byDay[today] ?? 0, byDay: work.byDay };
}

/**
 * Extra gems the season adds to your balance: advent gem doors, and every
 * cane you haven't spent at HOLIDAY.rate each. Since Rewards 3 there is one
 * currency, so canes count as gems the moment you earn them.
 */
export function holidayGems(events: XpEvent[], today: string, h: HolidayPrefs | undefined): number {
  const p = h ?? EMPTY_HOLIDAY;
  return adventGems(p.advent) + canes(events, today, p).balance * HOLIDAY.rate;
}
