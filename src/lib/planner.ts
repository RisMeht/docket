/*
 * Planner helpers (pure, so they're easy to test):
 *  - workload: minutes of work on each of the next days
 *  - spread: moves that even out a crunch day
 *  - fitIn: the best things to do in the time you have
 *  - studyDays: when to put study sessions before a test
 */
import { DateTime } from "luxon";

export type WorkItem = {
  kind: "assignment" | "task";
  id: string;
  title: string;
  course: string | null;
  /** Docket's id for the class, when there is one. */
  courseId?: string | null;
  color: string | null;
  /** yyyy-mm-dd it's due (student's day), or null. */
  due: string | null;
  /** yyyy-mm-dd they planned to work on it, or null. */
  planned: string | null;
  minutes: number;
  /** true when the student set the estimate themselves. */
  estimated: boolean;
  priority: "low" | "medium" | "high" | null;
};

/** A guess when there's no estimate: bigger assignments take longer. */
export function guessMinutes(points: number | null | undefined): number {
  if (points == null) return 30;
  if (points <= 10) return 20;
  if (points <= 30) return 30;
  if (points <= 60) return 45;
  if (points <= 100) return 60;
  return 90;
}

/** A day counts as heavy above this. */
export const CRUNCH_MINUTES = 180;

/** The day an item's work lands on: its planned day, else its due day;
 * anything overdue (or planned in the past) counts today. */
export function dayOf(i: WorkItem, today: string): string | null {
  const d = i.planned ?? i.due;
  if (!d) return null;
  return d < today ? today : d;
}

export function workload(items: WorkItem[], today: string, days = 14): { day: string; minutes: number; items: WorkItem[] }[] {
  const out = Array.from({ length: days }, (_, k) => ({ day: DateTime.fromISO(today).plus({ days: k }).toISODate()!, minutes: 0, items: [] as WorkItem[] }));
  const at = new Map(out.map((d) => [d.day, d]));
  for (const i of items) {
    const d = dayOf(i, today);
    const slot = d ? at.get(d) : undefined;
    if (!slot) continue;
    slot.minutes += i.minutes;
    slot.items.push(i);
  }
  return out;
}

/**
 * Even out a heavy day: move the items on it that aren't due that day (or
 * are due later) to the lightest earlier days, never before today and
 * never after their due date. Biggest first, until the day is under the
 * line. Returns the moves; nothing is changed.
 */
export function spread(load: ReturnType<typeof workload>, day: string, today: string): { item: WorkItem; to: string }[] {
  const minutes = new Map(load.map((d) => [d.day, d.minutes]));
  const target = load.find((d) => d.day === day);
  if (!target) return [];
  const moves: { item: WorkItem; to: string }[] = [];
  const movable = [...target.items].sort((a, b) => b.minutes - a.minutes);
  for (const item of movable) {
    if ((minutes.get(day) ?? 0) <= CRUNCH_MINUTES) break;
    // Earlier days you could do it on: from today up to the day before.
    const options = load.filter((d) => d.day >= today && d.day < day && (!item.due || d.day <= item.due));
    // Or later days, if it isn't due yet.
    const later = item.due && item.due > day ? load.filter((d) => d.day > day && d.day <= item.due!) : [];
    const pick = [...options, ...later].sort((a, b) => (minutes.get(a.day) ?? 0) - (minutes.get(b.day) ?? 0))[0];
    if (!pick || (minutes.get(pick.day) ?? 0) + item.minutes > CRUNCH_MINUTES) continue;
    minutes.set(pick.day, (minutes.get(pick.day) ?? 0) + item.minutes);
    minutes.set(day, (minutes.get(day) ?? 0) - item.minutes);
    moves.push({ item, to: pick.day });
  }
  return moves;
}

/** How pressing something is: overdue, due soon, planned today, flagged. */
function urgency(i: WorkItem, today: string): number {
  let s = 0;
  if (i.due) {
    const days = Math.round(DateTime.fromISO(i.due).diff(DateTime.fromISO(today), "days").days);
    s += days < 0 ? 100 : Math.max(0, 60 - days * 8);
  }
  if (i.planned && i.planned <= today) s += 40;
  if (i.priority === "high") s += 25;
  else if (i.priority === "medium") s += 10;
  return s;
}

/**
 * "Got 20 minutes?": the most pressing things that fit in the time,
 * whole items only, most pressing first. If nothing fits whole, the single
 * most pressing thing, to make a start on.
 */
export function fitIn(items: WorkItem[], minutes: number, today: string): { picks: WorkItem[]; used: number; start: WorkItem | null } {
  const ranked = [...items].sort((a, b) => urgency(b, today) - urgency(a, today) || a.minutes - b.minutes);
  const picks: WorkItem[] = [];
  let used = 0;
  for (const i of ranked) {
    if (used + i.minutes > minutes) continue;
    picks.push(i);
    used += i.minutes;
  }
  return { picks, used, start: picks.length ? null : ranked[0] ?? null };
}

/**
 * When to study for a test: `sessions` days spread evenly from tomorrow to
 * the day before the test, closer together near the end. Skips nothing:
 * weekends are fine for studying.
 */
export function studyDays(testDay: string, today: string, sessions: number): string[] {
  const start = DateTime.fromISO(today).plus({ days: 1 });
  const end = DateTime.fromISO(testDay).minus({ days: 1 });
  const span = Math.round(end.diff(start, "days").days);
  if (span < 0) return [today];
  const n = Math.max(1, Math.min(sessions, span + 1));
  const out = new Set<string>();
  for (let k = 0; k < n; k++) {
    // Ease in: more sessions toward the test.
    const t = n === 1 ? 1 : Math.sqrt(k / (n - 1));
    out.add(start.plus({ days: Math.round(t * span) }).toISODate()!);
  }
  // Fill any collisions with the nearest free day.
  for (let d = end; out.size < n && d >= start; d = d.minus({ days: 1 })) out.add(d.toISODate()!);
  return [...out].sort();
}

/** Move missed study sessions onto the days left before the test. */
export function reshuffle(missed: number, testDay: string, today: string, taken: string[]): string[] {
  const free: string[] = [];
  for (let d = DateTime.fromISO(today); d < DateTime.fromISO(testDay); d = d.plus({ days: 1 })) {
    const iso = d.toISODate()!;
    if (!taken.includes(iso)) free.push(iso);
  }
  if (!free.length) return Array(missed).fill(today);
  return Array.from({ length: missed }, (_, k) => free[Math.min(free.length - 1, Math.round((k + 1) * (free.length / (missed + 1))))]);
}
