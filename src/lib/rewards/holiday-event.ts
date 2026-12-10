/*
 * The Holiday event (Dec 9 2026 to Jan 4 2027): its pure rules, safe on the
 * client, the server and in tests. Behind the "holiday-event" SiteFlag
 * (lib/rewards/holiday-event-flag.ts).
 *
 * One currency: everything here pays gems.
 *  - The holiday bonus (lib/rewards/holiday.ts, since Dec 1, for everyone):
 *    20 gems for any day you finish something, plus 4 per 10 XP, up to 120 a
 *    day, and the advent doors. Unchanged, so nobody's balance moves.
 *  - On top, for event accounts: three event quests a day (15 gems each, 20
 *    more for all three) and Gift Rush (up to 40 gems a day, under a fifth of
 *    the best event day).
 *  - The event shop: a core collection for the whole event, and a limited
 *    drop of 4 new pieces every Monday (HOLIDAY_DROPS in catalog.ts).
 *
 * What can't be derived lives in rewards prefs `winter` (its name from the
 * first version of the event; no schema change): when the event reached the
 * account, Gift Rush runs, the banner and welcome. Accounts from that first
 * version may carry cane fields (`spent`, `game.canes`); they're read here so
 * nothing anyone earned or spent changes value.
 */
import { DateTime } from "luxon";
import { EVENT_QUEST_WINDOW, type EventQuest, type XpEvent } from "@/lib/rewards/engine";
import { HOLIDAY, canes as holidayCanes, holidayGems, type HolidayPrefs } from "@/lib/rewards/holiday";

export const HOLIDAY_EVENT = {
  id: "holiday-26",
  name: "Holiday event",
  starts: EVENT_QUEST_WINDOW.from,
  ends: EVENT_QUEST_WINDOW.to,
  perEventQuest: 15,
  allEventQuests: 20,
  /** Gift Rush gems a day. */
  gameCap: 40,
  /** The holiday bonus most a day (holiday.ts dayCap canes x rate). */
  bonusCap: HOLIDAY.dayCap * HOLIDAY.rate,
  game: {
    seconds: 30,
    freePlays: 1,
    /** Things finished today per extra play. */
    perPlay: 2,
    maxPlays: 4,
    /** Points: a gift 10, a candy cane 15, a star 25, times the streak (1x to 5x). */
    gift: 10,
    cane: 15,
    star: 25,
    maxMultiplier: 5,
    /** Sanity limits for a 30 s run (the spawner can't produce more). */
    maxScore: 4200,
    maxCatches: 70,
    minMs: 28_000,
    maxMs: 10 * 60_000,
    /** One gem per this many points, up to runCap a run. */
    scorePerGem: 60,
    runCap: 20,
  },
} as const;

export type GiftRushLog = {
  day: string;
  used: number;
  pending: { id: string; at: string } | null;
  /** Gems Gift Rush paid, by day (already capped). */
  gems?: Record<string, number>;
  /** First version: candy canes by day (4 gems each). */
  canes?: Record<string, number>;
  best: number;
  week: string;
  weekBest: number;
};

export type HolidayEventPrefs = {
  /** First day the event counts for this account. */
  from: string;
  game: GiftRushLog;
  /** First version: candy canes spent in its shop (2 gems each). */
  spent?: number;
  welcomed?: boolean;
  bannerHidden?: boolean;
};

export const eventOn = (today: string) => today >= HOLIDAY_EVENT.starts && today <= HOLIDAY_EVENT.ends;
export const eventOver = (today: string) => today > HOLIDAY_EVENT.ends;
export const eventDaysLeft = (today: string) => Math.max(0, Math.round(DateTime.fromISO(HOLIDAY_EVENT.ends).diff(DateTime.fromISO(today), "days").days) + 1);
/** The end of Jan 4 in the student's own time zone. */
export const eventEndsAt = (timezone: string) => DateTime.fromISO(HOLIDAY_EVENT.ends, { zone: timezone || "UTC" }).endOf("day").toMillis();
export const mondayOf = (day: string) => DateTime.fromISO(day).startOf("week").toISODate()!;

export const EMPTY_GAME: GiftRushLog = { day: "", used: 0, pending: null, gems: {}, best: 0, week: "", weekBest: 0 };
export const startEvent = (today: string): HolidayEventPrefs => ({ from: today, game: { ...EMPTY_GAME } });

/** Gift Rush gems paid on a day (first-version canes at 4 gems each). */
export const gamePaid = (g: GiftRushLog, day: string) => Math.min(HOLIDAY_EVENT.gameCap, g.gems?.[day] ?? (g.canes?.[day] ?? 0) * 4);

export type EventDay = { bonus: number; quests: number; game: number; total: number };

/** What a day paid: holiday bonus, event quests and Gift Rush, in gems. */
export function eventDay(day: string, events: XpEvent[], eventQuests: Record<string, EventQuest[]>, w: HolidayEventPrefs, h: HolidayPrefs | undefined): EventDay {
  const bonus = (holidayCanes(events, day, h).byDay[day] ?? 0) * HOLIDAY.rate;
  const eq = day >= w.from ? (eventQuests[day] ?? []) : [];
  const done = eq.filter((q) => q.done).length;
  const quests = done * HOLIDAY_EVENT.perEventQuest + (eq.length && done === eq.length ? HOLIDAY_EVENT.allEventQuests : 0);
  const game = day >= w.from ? gamePaid(w.game, day) : 0;
  return { bonus, quests, game, total: bonus + quests + game };
}

/** Gems from event quests and Gift Rush (the holiday bonus is counted apart). */
export function eventExtraGems(eventQuests: Record<string, EventQuest[]>, today: string, w: HolidayEventPrefs): number {
  let n = 0;
  const to = today < HOLIDAY_EVENT.ends ? today : HOLIDAY_EVENT.ends;
  for (let d = w.from; d <= to; d = DateTime.fromISO(d).plus({ days: 1 }).toISODate()!) {
    const eq = eventQuests[d] ?? [];
    const done = eq.filter((q) => q.done).length;
    n += done * HOLIDAY_EVENT.perEventQuest + (eq.length && done === eq.length ? HOLIDAY_EVENT.allEventQuests : 0);
    n += gamePaid(w.game, d);
  }
  // First version: canes spent in its shop.
  return n - (w.spent ?? 0) * 2;
}

/**
 * Every holiday gem in a balance: the holiday bonus (all accounts, as
 * before) and, for event accounts, event quests and Gift Rush.
 */
export function seasonGems(events: XpEvent[], eventQuests: Record<string, EventQuest[]>, today: string, h: HolidayPrefs | undefined, w: HolidayEventPrefs | undefined): number {
  return holidayGems(events, today, h) + (w ? eventExtraGems(eventQuests, today, w) : 0);
}

// ------------------------------------------------------------ Gift Rush

/** Plays today: one free, one more for every 2 things finished, up to 4. */
export const playsAllowed = (doneToday: number) => Math.min(HOLIDAY_EVENT.game.maxPlays, HOLIDAY_EVENT.game.freePlays + Math.floor(Math.max(0, doneToday) / HOLIDAY_EVENT.game.perPlay));
export const playsUsed = (g: GiftRushLog | undefined, today: string) => (g && g.day === today ? g.used : 0);
export const playsLeft = (g: GiftRushLog | undefined, today: string, doneToday: number) => Math.max(0, playsAllowed(doneToday) - playsUsed(g, today));
/** Things to finish for the next play, or null at the daily max. */
export function nextPlayIn(doneToday: number): number | null {
  if (playsAllowed(doneToday) >= HOLIDAY_EVENT.game.maxPlays) return null;
  return HOLIDAY_EVENT.game.perPlay - (Math.max(0, doneToday) % HOLIDAY_EVENT.game.perPlay);
}

export type RunReport = { score: number; caught: number; coal: number; maxCombo: number };

/** Can this run have happened? Checked on the server against its own clock. */
export function checkRun(r: RunReport, startedAt: string, now: Date): string | null {
  const g = HOLIDAY_EVENT.game;
  if (![r.score, r.caught, r.coal, r.maxCombo].every((n) => Number.isInteger(n) && n >= 0)) return "That score doesn't add up";
  const ms = now.getTime() - Date.parse(startedAt);
  if (!(ms >= g.minMs)) return "That run was too short";
  if (ms > g.maxMs) return "That run timed out";
  if (r.score > g.maxScore || r.caught > g.maxCatches) return "That score is out of range";
  if (r.score % 5 !== 0) return "That score doesn't add up";
  if (r.score > r.caught * g.star * g.maxMultiplier) return "That score doesn't add up";
  if (r.maxCombo > r.caught) return "That score doesn't add up";
  if (r.caught > 0 && r.score < r.caught * g.gift) return "That score doesn't add up";
  return null;
}

/** Gems for a run, given what Gift Rush already paid today. */
export function gemsForRun(score: number, alreadyToday: number): number {
  const g = HOLIDAY_EVENT.game;
  const raw = Math.min(g.runCap, Math.floor(Math.max(0, score) / g.scorePerGem));
  return Math.max(0, Math.min(raw, HOLIDAY_EVENT.gameCap - alreadyToday));
}

/** Records a finished run: gems, best and this week's best. */
export function recordRun(g: GiftRushLog, today: string, score: number): { game: GiftRushLog; gems: number } {
  const already = gamePaid(g, today);
  const gems = gemsForRun(score, already);
  const week = mondayOf(today);
  const weekBest = g.week === week ? Math.max(g.weekBest, score) : score;
  return { gems, game: { ...g, pending: null, gems: { ...(g.gems ?? {}), [today]: already + gems }, best: Math.max(g.best, score), week, weekBest } };
}
