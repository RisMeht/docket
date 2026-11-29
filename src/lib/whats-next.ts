/*
 * What's next on Today: the one thing worth doing now, why, and what comes
 * after it. Not just "the soonest due date": it weighs how close each thing
 * is, what you planned for today, what you flagged, how big it is and what
 * slipped past its date, then says the reason in one plain sentence.
 * Pure (tested in whats-next.test.ts). The AI only runs when you tap Ask.
 */

import { DateTime } from "luxon";

export interface NextCandidate {
  kind: "assignment" | "task";
  id: string;
  title: string;
  /** Short class name, or null for your own tasks. */
  course: string | null;
  color: string | null;
  /** Due time in ms, or null with no date. */
  due: number | null;
  /** "Online upload", "Quiz", "Your task"... */
  how: string | null;
  /** Turned in through Canvas (so the button says Turn it in). */
  turnIn: boolean;
  starred: boolean;
  priority: "low" | "medium" | "high" | null;
  /** Your estimate in minutes, if you gave one. */
  estimate: number | null;
  /** Past its date and not done (Catch up material). */
  missing: boolean;
  /** Position in today's plan (0 first), or null when not planned today. */
  planned: number | null;
}

export type NextWhy = "urgent" | "planned" | "today" | "late" | "tomorrow" | "flagged" | "big" | "ahead";

export interface NextPick {
  item: NextCandidate;
  why: NextWhy;
  /** One sentence on why this one, now. */
  reason: string;
  /** "in 40 min", "in 1 day 17 h", "2 days late". */
  when: string;
  tone: "danger" | "warning" | "calm";
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Missing work older than this is left to Catch up, not What's next. */
const LATE_WINDOW = 7 * DAY;
/** Nothing further out than this is suggested. */
const HORIZON = 14 * DAY;

/** How long is left. Past a day it agrees with the "Due tomorrow / Friday"
 * line: rounding 39 hours up used to say "in 2 days" for tomorrow afternoon. */
export function untilLabel(ms: number, due?: DateTime, now?: DateTime) {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `in ${h} h ${min % 60} min` : `in ${h} h`;
  if (h < 48) return h === 24 ? "in 1 day" : `in 1 day ${h - 24} h`;
  const d = due && now ? Math.round(due.startOf("day").diff(now.startOf("day"), "days").days) : Math.floor(h / 24);
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

/** "about 45 min", "about 1 h 30 min". */
export function aboutMinutes(m: number) {
  if (m < 60) return `about ${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `about ${h} h${r ? ` ${r} min` : ""}`;
}

function dayWord(due: DateTime, now: DateTime) {
  if (due.hasSame(now, "day")) return "today";
  if (due.hasSame(now.plus({ days: 1 }), "day")) return "tomorrow";
  if (due < now.startOf("day")) return due.toFormat("cccc");
  return due.diff(now.startOf("day"), "days").days < 7 ? due.toFormat("cccc") : due.toFormat("LLL d");
}

function timeWord(due: DateTime) {
  return due.minute === 0 ? due.toFormat("h a") : due.toFormat("h:mm a");
}

/** Which bucket a candidate falls in, or null when it shouldn't be suggested. */
function classify(c: NextCandidate, nowMs: number, now: DateTime): NextWhy | null {
  if (c.missing) {
    if (c.due === null || nowMs - c.due > LATE_WINDOW) return null;
    return "late";
  }
  if (c.due !== null && c.due <= nowMs) return null;
  if (c.due !== null && c.due - nowMs < 3 * HOUR) return "urgent";
  if (c.planned !== null) return "planned";
  if (c.due === null) return null;
  if (c.due - nowMs > HORIZON) return null;
  const due = DateTime.fromMillis(c.due, { zone: now.zoneName ?? undefined });
  if (due.hasSame(now, "day")) return "today";
  if (due.hasSame(now.plus({ days: 1 }), "day")) return "tomorrow";
  const days = due.startOf("day").diff(now.startOf("day"), "days").days;
  if ((c.priority === "high" || c.starred) && days <= 7) return "flagged";
  if ((c.estimate ?? 0) >= 90 && days <= 5) return "big";
  return "ahead";
}

const ORDER: NextWhy[] = ["urgent", "planned", "today", "late", "tomorrow", "flagged", "big", "ahead"];

function reasonFor(why: NextWhy, c: NextCandidate, now: DateTime, nowMs: number, ctx: { planned: number }): string {
  const due = c.due !== null ? DateTime.fromMillis(c.due, { zone: now.zoneName ?? undefined }) : null;
  const est = c.estimate ? ` It takes ${aboutMinutes(c.estimate)}.` : "";
  switch (why) {
    case "urgent":
      return `Due at ${timeWord(due!)}, so this one comes first.${c.estimate && c.estimate * 60_000 > (c.due! - nowMs) ? " Start now to make it." : ""}`;
    case "planned":
      return c.planned === 0
        ? `First on ${now.hour >= 15 ? "tonight's" : "today's"} plan${ctx.planned > 1 ? `, with ${ctx.planned - 1} more after it` : ""}.${est}`
        : `Next on ${now.hour >= 15 ? "tonight's" : "today's"} plan.${est}`;
    case "today":
      return `Due today at ${timeWord(due!)}.${est || " Getting it done early leaves the rest of the day free."}`;
    case "late":
      return `It was due ${dayWord(due!, now)}. Turning it in now is the quickest win you have.`;
    case "tomorrow":
      return now.hour >= 15
        ? `Due tomorrow at ${timeWord(due!)}. Finish it tonight and the morning stays easy.`
        : `Due tomorrow at ${timeWord(due!)}. Doing it today keeps tomorrow light.${est}`;
    case "flagged":
      return `You ${c.priority === "high" ? "marked this high priority" : "starred this"}, and it's due ${dayWord(due!, now)}.`;
    case "big":
      return `A big one (${aboutMinutes(c.estimate!)}) due ${dayWord(due!, now)}. Starting today splits it across a few days.`;
    case "ahead":
      return `Nothing is due today. Getting ahead on this means a calmer ${due!.toFormat("cccc")}.`;
  }
}

function whenFor(c: NextCandidate, nowMs: number, now: DateTime) {
  if (c.due === null) return "";
  const due = DateTime.fromMillis(c.due, { zone: now.zoneName ?? undefined });
  if (c.due <= nowMs) {
    const d = Math.round(now.startOf("day").diff(due.startOf("day"), "days").days);
    return d <= 0 ? "late" : d === 1 ? "1 day late" : `${d} days late`;
  }
  return untilLabel(c.due - nowMs, due, now);
}

/**
 * Everything worth suggesting, best first. The first is What's next; the
 * rest are "After that" and what "Something else" steps through.
 */
export function rankNext(cands: NextCandidate[], now: DateTime): NextPick[] {
  const nowMs = now.toMillis();
  const planned = cands.filter((c) => c.planned !== null && !c.missing).length;
  const out: { pick: NextPick; rank: number; key: number }[] = [];
  for (const c of cands) {
    const why = classify(c, nowMs, now);
    if (!why) continue;
    const rank = ORDER.indexOf(why);
    // Inside a bucket: plan order for planned work, newest first for late
    // work (likeliest to still be accepted), otherwise soonest first.
    const key = why === "planned" ? (c.planned ?? 0) : why === "late" ? -(c.due ?? 0) : (c.due ?? Infinity);
    const left = c.due !== null ? c.due - nowMs : Infinity;
    const tone = why === "late" || left < 3 * HOUR ? "danger" : left < DAY ? "warning" : "calm";
    out.push({ pick: { item: c, why, reason: reasonFor(why, c, now, nowMs, { planned }), when: whenFor(c, nowMs, now), tone }, rank, key });
  }
  out.sort((a, b) => a.rank - b.rank || a.key - b.key || a.pick.item.title.localeCompare(b.pick.item.title));
  // One late thing at most: the rest of the late pile is Catch up's job, and
  // repeating it here would bury what's coming up.
  let late = 0;
  return out.filter((o) => o.pick.why !== "late" || late++ === 0).map((o) => o.pick);
}

/** The short due line under the title: "Monday at 1:55 PM". */
export function dueLine(c: NextCandidate, now: DateTime) {
  if (c.due === null) return "No due date";
  const due = DateTime.fromMillis(c.due, { zone: now.zoneName ?? undefined });
  const word = dayWord(due, now);
  if (c.due < now.toMillis()) return `Was due ${word} at ${timeWord(due)}`;
  return `${word[0].toUpperCase()}${word.slice(1)} at ${timeWord(due)}`;
}

/** What Ask sends the assistant: short enough to read in the box, and the
 * assistant looks up the rest itself. */
export function askPrompt(picks: NextPick[]) {
  if (!picks.length) return "Nothing is due for two weeks. What could I get ahead on?";
  return `What should I work on next? Docket picked ${picks[0].item.title}. Give me a short plan for the rest of today.`;
}
