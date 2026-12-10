import { DateTime } from "luxon";

/*
 * Instant, free natural-language parsing for quick add ("essay due friday
 * at 5pm high priority"). Runs in the browser as you type — no AI call,
 * no credits — and pulls the date and priority out of the title.
 */

export type Priority = "low" | "medium" | "high";
export interface ParsedTask {
  title: string;
  due: DateTime | null;
  /** Whether a time of day was given (otherwise due = end of day). */
  hasTime: boolean;
  priority: Priority | null;
}

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
// Full day names anywhere; short ones ("sun", "sat") only after due/by/on,
// so "draw the sun" keeps its title.
const WD_FULL = "(monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
const WD_SHORT = "(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const LEAD = "(?:\\b(?:due|by|on|for)\\s+)?";

function weekdayIndex(w: string) {
  return WEEKDAYS.findIndex((d) => d.startsWith(w.slice(0, 3).toLowerCase())) + 1; // luxon: 1 = Monday
}

/* eslint-disable @typescript-eslint/no-unused-expressions -- `take(a) || take(b)`: the first pattern that matches wins */
export function parseTask(input: string, now = DateTime.now()): ParsedTask {
  let text = ` ${input} `;
  let priority: Priority | null = null;
  let day: DateTime | null = null;
  let time: { h: number; m: number } | null = null;

  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = text.match(re);
    if (!m) return false;
    fn(m);
    text = text.replace(m[0], " ");
    return true;
  };

  // Priority — only explicit phrases, so "high school" stays a title.
  take(/\b(high|medium|med|low)\s+priority\b|\bpriority\s+(high|medium|med|low)\b/i, (m) => {
    const p = (m[1] ?? m[2]).toLowerCase();
    priority = p === "med" ? "medium" : (p as Priority);
  }) ||
    take(/\b(urgent|asap)\b|(?:^|\s)!{2,}(?=\s|$)/i, () => {
      priority = "high";
    }) ||
    // A bare level as the very last word ("bio lab friday 3pm high").
    take(/\s(high|medium|med|low)\s+$/i, (m) => {
      const p = m[1].toLowerCase();
      priority = p === "med" ? "medium" : (p as Priority);
    });

  // Time of day.
  take(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, (m) => {
    let h = Number(m[1]) % 12;
    if (m[3].toLowerCase() === "pm") h += 12;
    time = { h, m: Number(m[2] ?? 0) };
  }) ||
    take(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/, (m) => {
      time = { h: Number(m[1]), m: Number(m[2]) };
    }) ||
    take(/\b(?:at\s+)?(noon|midnight)\b/i, (m) => {
      time = m[1].toLowerCase() === "noon" ? { h: 12, m: 0 } : { h: 23, m: 59 };
    });

  // Day.
  const today = now.startOf("day");
  take(new RegExp(`${LEAD}\\b(today|tonight|tmrw|tmr|tomorrow)\\b`, "i"), (m) => {
    const w = m[1].toLowerCase();
    day = w === "today" || w === "tonight" ? today : today.plus({ days: 1 });
    if (w === "tonight" && !time) time = { h: 20, m: 0 };
  }) ||
    take(new RegExp(`${LEAD}\\bin\\s+(\\d{1,2})\\s+(day|days|week|weeks)\\b`, "i"), (m) => {
      const n = Number(m[1]);
      day = today.plus(m[2].toLowerCase().startsWith("week") ? { weeks: n } : { days: n });
    }) ||
    take(new RegExp(`${LEAD}\\bnext\\s+week\\b`, "i"), () => {
      day = today.plus({ weeks: 1 }).startOf("week");
    }) ||
    take(new RegExp(`${LEAD}\\b(this\\s+)?weekend\\b`, "i"), () => {
      day = today.weekday >= 6 ? today : today.set({ weekday: 6 });
    }) ||
    take(new RegExp(`(?:${LEAD}\\b(next\\s+|this\\s+)?${WD_FULL}|\\b(?:due|by|on)\\s+(next\\s+|this\\s+)?${WD_SHORT})\\b`, "i"), (m) => {
      m = [m[0], m[1] ?? m[3], m[2] ?? m[4]] as unknown as RegExpMatchArray;
      const target = weekdayIndex(m[2]);
      let d = today.set({ weekday: target as 1 | 2 | 3 | 4 | 5 | 6 | 7 });
      if (d <= today) d = d.plus({ weeks: 1 });
      // "next friday" said on a Wednesday means the Friday of next week.
      if (m[1]?.toLowerCase().startsWith("next") && d.hasSame(today, "week")) d = d.plus({ weeks: 1 });
      day = d;
    }) ||
    take(new RegExp(`${LEAD}\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"), (m) => {
      const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
      let d = today.set({ month, day: Number(m[2]) });
      if (d < today) d = d.plus({ years: 1 });
      day = d;
    }) ||
    take(new RegExp(`${LEAD}\\b(\\d{1,2})/(\\d{1,2})\\b`), (m) => {
      let d = today.set({ month: Number(m[1]), day: Number(m[2]) });
      if (!d.isValid) return;
      if (d < today) d = d.plus({ years: 1 });
      day = d;
    });

  // A time on its own means today (or tomorrow, if it's already passed).
  const t = time as { h: number; m: number } | null;
  let due: DateTime | null = null;
  if (day || t) {
    let base: DateTime = day ?? today;
    base = t ? base.set({ hour: t.h, minute: t.m }) : base.set({ hour: 23, minute: 59 });
    if (!day && t && base < now) base = base.plus({ days: 1 });
    due = base;
  }

  const title = text
    .replace(/\s+(due|by|on|at|for)\s*$/i, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/[,;–-]+$/, "")
    .trim();
  return { title, due, hasTime: !!t, priority };
}
/* eslint-enable @typescript-eslint/no-unused-expressions */

export function describeDue(due: DateTime, now = DateTime.now()): string {
  const days = Math.round(due.startOf("day").diff(now.startOf("day"), "days").days);
  const dayLabel = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 1 && days < 7 ? due.toFormat("cccc") : due.toFormat("ccc, LLL d");
  const timeLabel = due.hour === 23 && due.minute === 59 ? "" : ` · ${due.toFormat(due.minute ? "h:mm a" : "h a")}`;
  return dayLabel + timeLabel;
}

// Words that are task words or course-name noise, never a class on their own.
const COURSE_STOP = new Set(["the", "and", "for", "due", "lab", "read", "test", "quiz", "essay", "homework", "study", "finish", "work", "project", "paper", "notes", "review", "with", "from", "this", "that", "next", "today", "tomorrow", "tonight", "high", "low", "medium", "block", "period", "section", "semester", "fall", "spring", "winter", "summer", "honors", "class", "course", "intro", "introduction", "advanced", "grade", "world", "worksheet", "practice", "problems", "chapter", "unit", "write", "draft", "final", "midterm", "exam"]);

/** The class a quick-add names, like "bio" in "bio lab friday": a word that
 * is (or starts) a word of exactly one class's code or name. Free, instant. */
export function matchCourse<T extends { id: string; name: string; courseCode: string | null }>(text: string, courses: T[]): T | null {
  const tokens = text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  const wordsOf = new Map(courses.map((c) => [c.id, `${c.courseCode ?? ""} ${c.name}`.toLowerCase().match(/[a-z]+/g) ?? []]));
  for (const t of tokens) {
    if (COURSE_STOP.has(t)) continue;
    const hits = courses.filter((c) => wordsOf.get(c.id)!.some((w) => !COURSE_STOP.has(w) && (w === t || (w.length >= 4 && w.startsWith(t)))));
    if (hits.length === 1) return hits[0];
  }
  return null;
}
