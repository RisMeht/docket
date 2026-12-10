/*
 * Winter Break (Dec 9 2026 to Jan 4 2027): the event's pure rules, safe on
 * the client, the server and in tests. Behind the "winter-break" SiteFlag
 * (lib/rewards/winter-flag.ts).
 *
 * Candy canes are the event's own currency. Like XP they're DERIVED from
 * work you actually finished, so un-checking something takes its canes back.
 * Only what can't be derived is stored, in rewards prefs `winter` (no schema
 * change): canes spent, honest focus minutes, Gift Rush runs.
 *
 *  - Finished work, quests, event quests and honest focus pay canes, up to
 *    WINTER.workCap a day. Gift Rush pays on top, up to WINTER.gameCap a day
 *    (a fifth of the best possible day, never more than a quarter).
 *  - Advent doors opened during the event pay their canes too (no cap: one
 *    door a day at most).
 *  - When the event ends, leftover canes turn into gems at WINTER.rate.
 *
 * Before this event, "Holidays on Docket" canes (lib/rewards/holiday.ts)
 * counted as gems straight away. When the event reaches an account, what
 * those canes were worth is frozen as gems (`carry`), so nobody loses
 * anything, and canes start counting here instead.
 */
import { DateTime } from "luxon";
import { EVENT_QUEST_WINDOW, type EventQuest, type XpEvent } from "@/lib/rewards/engine";
import { ADVENT, HOLIDAY, adventGems, canes as holidayCanes, holidayGems, type HolidayPrefs } from "@/lib/rewards/holiday";

export const WINTER = {
  id: "winter-26",
  name: "Winter Break",
  starts: EVENT_QUEST_WINDOW.from,
  ends: EVENT_QUEST_WINDOW.to,
  /** Gems for each cane left when the event ends. */
  rate: 2,
  /** Canes a day from work, quests and focus. */
  workCap: 40,
  /** Canes a day from Gift Rush (on top of workCap). */
  gameCap: 10,
  perAssignment: 3,
  perTask: 2,
  perQuest: 2,
  allQuests: 3,
  perEventQuest: 3,
  allEventQuests: 4,
  /** One cane per this many honest focus minutes, up to focusCap canes a day. */
  focusMinutes: 10,
  focusCap: 6,
  game: {
    seconds: 30,
    freePlays: 1,
    /** Things finished today per extra play. */
    perPlay: 2,
    maxPlays: 4,
    /** Points: a gift 10, a cane 15, times the combo (1x to 5x). */
    gift: 10,
    cane: 15,
    maxMultiplier: 5,
    /** Sanity limits for a 30 s run (the spawner can't produce more). */
    maxScore: 3600,
    maxCatches: 70,
    minMs: 28_000,
    maxMs: 10 * 60_000,
    /** One cane per this many points, up to runCap a run. */
    scorePerCane: 300,
    runCap: 5,
  },
} as const;

export type WinterGame = {
  /** Day of `used`. */
  day: string;
  used: number;
  /** The run in progress (one at a time), started on the server. */
  pending: { id: string; at: string } | null;
  /** Canes Gift Rush paid, by day (already capped). */
  canes: Record<string, number>;
  best: number;
  /** Monday of `weekBest`. */
  week: string;
  weekBest: number;
};

export type WinterPrefs = {
  /** First day canes count for this account (the day the event reached it). */
  from: string;
  /** Gems the old holiday canes were worth when the event reached this account. */
  carry: number;
  /** Advent doors and given canes already counted in `carry`. */
  doorsBefore: number[];
  extraBefore: number;
  spent: number;
  /** Honest focus minutes accepted during the event, by day. */
  focus: Record<string, number>;
  game: WinterGame;
  /** The leftover-canes toast has been shown. */
  toasted?: boolean;
  /** Hid the festive banner on Today and Rewards. */
  bannerHidden?: boolean;
};

export const winterOn = (today: string) => today >= WINTER.starts && today <= WINTER.ends;
export const winterOver = (today: string) => today > WINTER.ends;
/** Days left, counting today. */
export const winterDaysLeft = (today: string) => Math.max(0, Math.round(DateTime.fromISO(WINTER.ends).diff(DateTime.fromISO(today), "days").days) + 1);
/** When the event ends: the end of Jan 4 in the student's own time zone. */
export const winterEndsAt = (timezone: string) => DateTime.fromISO(WINTER.ends, { zone: timezone || "UTC" }).endOf("day").toMillis();
export const mondayOf = (day: string) => DateTime.fromISO(day).startOf("week").toISODate()!;

const EMPTY_GAME: WinterGame = { day: "", used: 0, pending: null, canes: {}, best: 0, week: "", weekBest: 0 };

/** The event reaching an account: freeze the old canes as gems. */
export function startWinter(events: XpEvent[], today: string, h: HolidayPrefs | undefined): WinterPrefs {
  const yesterday = DateTime.fromISO(today).minus({ days: 1 }).toISODate()!;
  const old = holidayCanes(events, yesterday, h);
  return { from: today, carry: old.balance * HOLIDAY.rate, doorsBefore: [...(h?.advent ?? [])], extraBefore: h?.extra ?? 0, spent: 0, focus: {}, game: { ...EMPTY_GAME } };
}

export type WinterDay = {
  assignments: number;
  tasks: number;
  quests: number;
  eventQuests: number;
  focus: number;
  /** Work canes after the daily cap. */
  work: number;
  game: number;
  total: number;
};

/** Canes for one day, by source. */
export function winterDay(day: string, events: XpEvent[], eventQuests: Record<string, EventQuest[]>, w: Pick<WinterPrefs, "focus" | "game">): WinterDay {
  let a = 0, t = 0, q = 0, all = 0;
  for (const e of events) {
    if (e.day !== day || e.xp <= 0) continue;
    if (e.kind === "assignment") a++;
    else if (e.kind === "task") t++;
    else if (e.kind === "quest") {
      if (e.label.startsWith("Quest:")) q++;
      else all++;
    }
  }
  const eq = eventQuests[day] ?? [];
  const eqDone = eq.filter((x) => x.done).length;
  const parts = {
    assignments: a * WINTER.perAssignment,
    tasks: t * WINTER.perTask,
    quests: q * WINTER.perQuest + (all ? WINTER.allQuests : 0),
    eventQuests: eqDone * WINTER.perEventQuest + (eq.length && eqDone === eq.length ? WINTER.allEventQuests : 0),
    focus: Math.min(WINTER.focusCap, Math.floor((w.focus[day] ?? 0) / WINTER.focusMinutes)),
  };
  const work = Math.min(WINTER.workCap, parts.assignments + parts.tasks + parts.quests + parts.eventQuests + parts.focus);
  const game = Math.min(WINTER.gameCap, w.game.canes[day] ?? 0);
  return { ...parts, work, game, total: work + game };
}

export type WinterWallet = { earned: number; balance: number; advent: number; today: WinterDay; byDay: Record<string, number> };

/** Every cane this account has earned in the event, and what's left. */
export function winterWallet(events: XpEvent[], eventQuests: Record<string, EventQuest[]>, today: string, w: WinterPrefs, h: HolidayPrefs | undefined): WinterWallet {
  const byDay: Record<string, number> = {};
  let earned = 0;
  const to = today < WINTER.ends ? today : WINTER.ends;
  for (let d = w.from; d <= to; d = DateTime.fromISO(d).plus({ days: 1 }).toISODate()!) {
    const n = winterDay(d, events, eventQuests, w).total;
    if (n) byDay[d] = n;
    earned += n;
  }
  const before = new Set(w.doorsBefore);
  const advent = (h?.advent ?? []).filter((n) => !before.has(n)).reduce((s, n) => s + (ADVENT[n]?.canes ?? 0), 0);
  const extra = Math.max(0, (h?.extra ?? 0) - w.extraBefore);
  earned += advent + extra;
  return { earned, balance: Math.max(0, earned - w.spent), advent, today: winterDay(today, events, eventQuests, w), byDay };
}

/** Gems leftover canes become once the event is over. */
export const convertCanes = (balance: number) => Math.max(0, Math.floor(balance)) * WINTER.rate;

/**
 * The holiday season's gems, whichever rules this account is on: the old
 * holidayGems, or (once Winter Break reached it) the frozen carry, advent
 * gem doors and, after Jan 4, every leftover cane at WINTER.rate.
 */
export function seasonGems(events: XpEvent[], eventQuests: Record<string, EventQuest[]>, today: string, h: HolidayPrefs | undefined, w: WinterPrefs | undefined): number {
  if (!w) return holidayGems(events, today, h);
  const gems = w.carry + adventGems(h?.advent ?? []);
  return winterOver(today) ? gems + convertCanes(winterWallet(events, eventQuests, today, w, h).balance) : gems;
}

// ------------------------------------------------------------ Gift Rush

/** Plays today: one free, one more for every 2 things finished, up to 4. */
export const playsAllowed = (doneToday: number) => Math.min(WINTER.game.maxPlays, WINTER.game.freePlays + Math.floor(Math.max(0, doneToday) / WINTER.game.perPlay));
export const playsUsed = (g: WinterGame | undefined, today: string) => (g && g.day === today ? g.used : 0);
export const playsLeft = (g: WinterGame | undefined, today: string, doneToday: number) => Math.max(0, playsAllowed(doneToday) - playsUsed(g, today));
/** Things to finish for the next play, or null at the daily max. */
export function nextPlayIn(doneToday: number): number | null {
  if (playsAllowed(doneToday) >= WINTER.game.maxPlays) return null;
  return WINTER.game.perPlay - (Math.max(0, doneToday) % WINTER.game.perPlay);
}

export type RunReport = { score: number; caught: number; coal: number; maxCombo: number };

/** Can this run have happened? Checked on the server against its own clock. */
export function checkRun(r: RunReport, startedAt: string, now: Date): string | null {
  const g = WINTER.game;
  const ints = [r.score, r.caught, r.coal, r.maxCombo].every((n) => Number.isInteger(n) && n >= 0);
  if (!ints) return "That score doesn't add up";
  const ms = now.getTime() - Date.parse(startedAt);
  if (!(ms >= g.minMs)) return "That run was too short";
  if (ms > g.maxMs) return "That run timed out";
  if (r.score > g.maxScore || r.caught > g.maxCatches) return "That score is out of range";
  if (r.score % 5 !== 0) return "That score doesn't add up";
  if (r.score > r.caught * g.cane * g.maxMultiplier) return "That score doesn't add up";
  if (r.maxCombo > r.caught) return "That score doesn't add up";
  // Ten points at least per catch.
  if (r.caught > 0 && r.score < r.caught * g.gift) return "That score doesn't add up";
  return null;
}

/** Canes for a run, given what Gift Rush already paid today. */
export function canesForRun(score: number, alreadyToday: number): number {
  const g = WINTER.game;
  const raw = Math.min(g.runCap, Math.floor(Math.max(0, score) / g.scorePerCane));
  return Math.max(0, Math.min(raw, WINTER.gameCap - alreadyToday));
}

/** Records a finished run: plays, canes, best and this week's best. */
export function recordRun(g: WinterGame, today: string, score: number): { game: WinterGame; canes: number } {
  const already = g.canes[today] ?? 0;
  const canes = canesForRun(score, already);
  const week = mondayOf(today);
  const weekBest = g.week === week ? Math.max(g.weekBest, score) : score;
  return { canes, game: { ...g, pending: null, canes: { ...g.canes, [today]: already + canes }, best: Math.max(g.best, score), week, weekBest } };
}

// ------------------------------------------------------------ the shop

/** Event pieces (lib/rewards/catalog.ts WINTER_ITEMS), by price tier. */
export const WINTER_TIERS = { treat: "1 to 2 days", gift: "about a week", goal: "most of the break" } as const;
export const tierOf = (canes: number): keyof typeof WINTER_TIERS => (canes <= 80 ? "treat" : canes <= 300 ? "gift" : "goal");
