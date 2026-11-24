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
