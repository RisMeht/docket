/*
 * Friends on Docket: the pure parts (safe on the client and in tests).
 *
 * A buddy streak is the number of days in a row you AND a friend both got
 * work done. It follows the same fair rules as your own streak: weekends
 * never break it, and neither does a school day either of you was caught up
 * on (nothing due left undone). Only days you were both active add to it.
 */
import { DateTime } from "luxon";

export const FRIEND_LIMIT = 30;
export const PENDING_LIMIT = 10;

/** Buddy streak milestones: each pays both friends once per friendship. */
export const BUDDY_MILESTONES = [
  { days: 3, gems: 15 },
  { days: 7, gems: 40 },
  { days: 14, gems: 80 },
  { days: 30, gems: 200 },
] as const;

const addDays = (d: string, n: number) => DateTime.fromISO(d).plus({ days: n }).toISODate()!;
const weekend = (d: string) => DateTime.fromISO(d).weekday >= 6;

export type Days = { active: Set<string>; held: Set<string> };

/**
 * Walks from the day you became friends to today.
 * - both active: +1
 * - a weekend, or each of you active or caught up: holds
 * - today, not done yet: pending (doesn't break it)
 * - anything else: back to 0
 */
export function buddyStreak(a: Days, b: Days, since: string, today: string): { streak: number; best: number; today: { you: boolean; them: boolean } } {
  let streak = 0;
  let best = 0;
  for (let d = since; d <= today; d = addDays(d, 1)) {
    const both = a.active.has(d) && b.active.has(d);
    if (both) {
      streak++;
      best = Math.max(best, streak);
    } else if (d === today || weekend(d)) {
      // pending today, or a weekend
    } else if ((a.active.has(d) || a.held.has(d)) && (b.active.has(d) || b.held.has(d))) {
      // both kept up, even if not both busy
    } else {
      streak = 0;
    }
  }
  return { streak, best, today: { you: a.active.has(today), them: b.active.has(today) } };
}

/** Milestones reached by `best` that haven't been paid yet. */
export const unpaidMilestones = (best: number, paid: number[]) => BUDDY_MILESTONES.filter((m) => best >= m.days && !paid.includes(m.days));

export const nextMilestone = (streak: number) => BUDDY_MILESTONES.find((m) => m.days > streak) ?? null;

/** One key per friendship, the same from either side. */
export const pairKey = (a: string, b: string) => `friend:${[a, b].sort().join(":")}`;

/*
 * Friend quests (like Duolingo's): each week, you and every friend share one
 * goal, finishing a number of things together (your work plus theirs,
 * Monday to Sunday). Hitting it pays you both, once per friendship a week.
 */
export const FRIEND_QUEST = { target: 12, gems: 60 } as const;

type WorkEvent = { day: string; kind: string; xp: number };
/** Things finished (assignments and tasks) from Monday on. */
export function workDoneSince(events: WorkEvent[], monday: string): number {
  return events.filter((e) => e.day >= monday && e.xp > 0 && (e.kind === "assignment" || e.kind === "task")).length;
}
export function friendQuest(mine: number, theirs: number, paidWeeks: string[], week: string) {
  const done = mine + theirs;
  return { mine, theirs, done, target: FRIEND_QUEST.target, gems: FRIEND_QUEST.gems, complete: done >= FRIEND_QUEST.target, paid: paidWeeks.includes(week) };
}

/*
 * Friend races (a friendly 1-on-1): challenge a friend to be first to finish
 * `goal` things (assignments or tasks) within 3 days of them accepting.
 * Docket pays the winner; nobody bets their own gems. One race per
 * friendship at a time.
 */
export const RACE = { goals: [3, 5, 8] as const, days: 3, acceptHours: 48, win: 80, tried: 20, tie: 40 } as const;
export type Race = {
  from: string;
  goal: number;
  /** When it was sent. */
  at: string;
  /** Set when accepted: the race runs from `start` to `end` (ISO). */
  start?: string | null;
  end?: string | null;
  paid?: boolean;
  /** Filled in when it's over. */
  result?: { winner: string | null; counts: Record<string, number>; at: string } | null;
};
type TimedEvent = { at: string; kind: string; xp: number };
const work = (events: TimedEvent[], from: string, to: string) =>
  events.filter((e) => e.xp > 0 && (e.kind === "assignment" || e.kind === "task") && e.at >= from && e.at < to).map((e) => e.at).sort();

/** Where a race stands. `a` and `b` are the two friends' ids and events. */
export function raceStatus(race: Race, a: { id: string; events: TimedEvent[] }, b: { id: string; events: TimedEvent[] }, now: string):
  | { phase: "invite" | "expired" }
  | { phase: "on" | "done"; counts: Record<string, number>; winner: string | null; endsAt: string } {
  if (!race.start || !race.end) {
    const expires = new Date(Date.parse(race.at) + RACE.acceptHours * 3_600_000).toISOString();
    return { phase: now >= expires ? "expired" : "invite" };
  }
  const until = now < race.end ? now : race.end;
  const wa = work(a.events, race.start, race.end), wb = work(b.events, race.start, race.end);
  const counts = { [a.id]: wa.filter((t) => t <= until).length, [b.id]: wb.filter((t) => t <= until).length };
  const ra = wa[race.goal - 1] && wa[race.goal - 1] <= until ? wa[race.goal - 1] : null;
  const rb = wb[race.goal - 1] && wb[race.goal - 1] <= until ? wb[race.goal - 1] : null;
  if (ra || rb) {
    const winner = ra && (!rb || ra < rb) ? a.id : rb && (!ra || rb < ra) ? b.id : null;
    return { phase: "done", counts, winner, endsAt: race.end };
  }
  if (now < race.end) return { phase: "on", counts, winner: null, endsAt: race.end };
  const winner = counts[a.id] > counts[b.id] ? a.id : counts[b.id] > counts[a.id] ? b.id : null;
  return { phase: "done", counts, winner, endsAt: race.end };
}

/** Gems for each side when a race ends. */
export function racePayout(winner: string | null, counts: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts)) out[id] = n < 1 ? 0 : winner === null ? RACE.tie : winner === id ? RACE.win : RACE.tried;
  return out;
}

/*
 * Gem gifts between friends. Friends only, any whole amount from 1, and a
 * daily cap on what one person can send (all friends together), so a second
 * account can't be used to farm gems for a main one. The weekly cap on what
 * one person can receive stays as a second guard. Gifts never change anyone's
 * level (level is earned XP), and they come out of the sender's own balance.
 * The server checks all of it (lib/friends.ts sendGems); every transfer is
 * logged, and that log is what the daily cap counts.
 */
export const GEM_GIFT = {
  /** Quick picks in the send sheet; any whole number from `min` works. */
  amounts: [5, 10, 25, 50],
  /** Fewest gems in one gift. */
  min: 1,
  /** Most gems anyone can send in a day (their own day), to all friends together. */
  perDay: 50,
  /** Most gems anyone can receive in a week, from all friends together. */
  receive: 150,
  /** Level the sender needs, so a brand new account can't send. */
  minLevel: 3,
  /** Days you need to have been friends first. */
  minDays: 3,
} as const;

export type GiftLedger = { week: string; sent: number; got: number };
export const emptyLedger = (week: string): GiftLedger => ({ week, sent: 0, got: 0 });
/** A ledger from an earlier week counts as empty. */
export const ledgerFor = (l: GiftLedger | null | undefined, week: string): GiftLedger => (l && l.week === week ? l : emptyLedger(week));

/** How many gems you can still send today (0 when you can't), why not, and
 * how many of today's are left before your balance is counted. */
export function giftRoom(o: { level: number; since: string | undefined; today: string; sentToday: number; balance: number }): { left: number; why: string | null; today: number } {
  const today = Math.max(0, GEM_GIFT.perDay - o.sentToday);
  if (o.level < GEM_GIFT.minLevel) return { left: 0, why: `Reach level ${GEM_GIFT.minLevel} to send gems`, today };
  const days = o.since ? Math.floor(DateTime.fromISO(o.today).diff(DateTime.fromISO(o.since), "days").days) : 0;
  if (days < GEM_GIFT.minDays) return { left: 0, why: `You can send gems after ${GEM_GIFT.minDays} days as friends`, today };
  if (today <= 0) return { left: 0, why: `You've sent today's ${GEM_GIFT.perDay} gems. You can send more tomorrow`, today: 0 };
  if (o.balance < GEM_GIFT.min) return { left: 0, why: "Earn a few more gems first", today };
  return { left: Math.min(today, Math.floor(o.balance)), why: null, today };
}

/** After a gift is logged, today's total is counted again (with it). If two
 * sends at once went over the cap, the later one is taken back out with
 * this message; null means it stays. */
export function overDailyCap(totalWithThis: number, amount: number): string | null {
  if (totalWithThis <= GEM_GIFT.perDay) return null;
  const left = Math.max(0, GEM_GIFT.perDay - (totalWithThis - amount));
  return left > 0 ? `You can send up to ${left} more today` : `You've sent today's ${GEM_GIFT.perDay} gems. You can send more tomorrow`;
}

/** Checks one gift against the room you have and what they can still receive. */
export function giftProblem(amount: number, room: { left: number; why: string | null }, theirGot: number): string | null {
  if (!Number.isInteger(amount) || amount < GEM_GIFT.min) return `Send at least ${GEM_GIFT.min} gem`;
  if (room.why) return room.why;
  if (amount > room.left) return `You can send up to ${room.left} more today`;
  if (theirGot + amount > GEM_GIFT.receive) return "They've had a lot of gems this week. Try again on Monday";
  return null;
}

/*
 * Nudges: the only messages friends can send each other. Each is a fixed,
 * kind line (no free text, so there's nothing to moderate), one a friend a day.
 */
export const NUDGES = [
  { id: "cheer", label: "You've got this", title: (n: string) => `${n} is cheering you on`, body: "Finish something today to keep your buddy streak going." },
  { id: "proud", label: "Nice work", title: (n: string) => `${n} says nice work`, body: "They saw what you got done. Keep it up." },
  { id: "study", label: "Study with me", title: (n: string) => `${n} is studying now`, body: "Open Docket and get one thing done together." },
  { id: "streak", label: "Save our streak", title: (n: string) => `${n} wants to keep your buddy streak`, body: "Finish one thing today so it keeps going." },
] as const;
export type NudgeId = (typeof NUDGES)[number]["id"];
export const nudgeById = (id: string | null | undefined) => NUDGES.find((n) => n.id === id) ?? NUDGES[0];
