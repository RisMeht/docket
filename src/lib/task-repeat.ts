import { DateTime } from "luxon";

export type Repeat = "daily" | "weekdays" | "weekly" | "biweekly" | "monthly";

export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: "Every day",
  weekdays: "Every weekday",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

/** The next occurrence after `from` (in the student's timezone, so "every
 * weekday at 8am" stays 8am across DST). Never in the past: if the task
 * was overdue, it rolls forward until it's after `now`. */
export function nextOccurrence(from: Date, repeat: Repeat, tz: string, now: Date = new Date()): Date {
  let d = DateTime.fromJSDate(from).setZone(tz);
  const step = () => {
    if (repeat === "daily") d = d.plus({ days: 1 });
    else if (repeat === "weekly") d = d.plus({ weeks: 1 });
    else if (repeat === "biweekly") d = d.plus({ weeks: 2 });
    else if (repeat === "monthly") d = d.plus({ months: 1 });
    else {
      d = d.plus({ days: 1 });
      while (d.weekday > 5) d = d.plus({ days: 1 });
    }
  };
  step();
  for (let i = 0; i < 400 && d.toMillis() <= now.getTime(); i++) step();
  return d.toJSDate();
}

export type Subtask = { id: string; title: string; done: boolean; minutes?: number | null };

export function parseSubtasks(raw: string | null | undefined): Subtask[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((s) => s && typeof s.title === "string").map((s) => ({ id: String(s.id), title: s.title, done: !!s.done, minutes: typeof s.minutes === "number" && s.minutes > 0 ? s.minutes : null })) : [];
  } catch {
    return [];
  }
}

/** A reminder set before the due date keeps its distance when the due date
 * moves ("1 day before" stays 1 day before). Returns the new reminder, or
 * undefined to leave it alone. */
export function shiftedReminder(oldDue: Date | null, newDue: Date | null, reminder: Date | null): Date | undefined {
  if (!oldDue || !newDue || !reminder || reminder.getTime() > oldDue.getTime()) return undefined;
  if (newDue.getTime() === oldDue.getTime()) return undefined;
  return new Date(reminder.getTime() + (newDue.getTime() - oldDue.getTime()));
}
