// Port of the website's src/lib/whats-next.ts (pure, same rules and copy):
// the one thing worth doing now, why, and what comes after.
import type { Assignment, Task } from "./types";
import { startOfDay } from "./dates";

export interface NextCandidate {
  kind: "assignment" | "task";
  id: string;
  title: string;
  course: string | null;
  color: string | null;
  due: number | null;
  turnIn: boolean;
  starred: boolean;
  priority: "low" | "medium" | "high" | null;
  estimate: number | null;
  missing: boolean;
}
export type NextWhy = "urgent" | "today" | "late" | "tomorrow" | "flagged" | "big" | "ahead";
export interface NextPick {
  item: NextCandidate;
  why: NextWhy;
  reason: string;
  when: string;
  tone: "danger" | "warning" | "calm";
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LATE_WINDOW = 7 * DAY;
const HORIZON = 14 * DAY;
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });

const days = (a: number, b: number) => Math.round((startOfDay(new Date(a)).getTime() - startOfDay(new Date(b)).getTime()) / DAY);

export function untilLabel(ms: number, dueMs: number, nowMs: number) {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `in ${h} h ${min % 60} min` : `in ${h} h`;
  if (h < 48) return h === 24 ? "in 1 day" : `in 1 day ${h - 24} h`;
  const d = days(dueMs, nowMs);
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

export function aboutMinutes(m: number) {
  if (m < 60) return `about ${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `about ${h} h${r ? ` ${r} min` : ""}`;
}

function classify(c: NextCandidate, now: number): NextWhy | null {
  if (c.missing) return c.due === null || now - c.due > LATE_WINDOW ? null : "late";
  if (c.due === null || c.due <= now) return null;
  if (c.due - now < 3 * HOUR) return "urgent";
  if (c.due - now > HORIZON) return null;
  const d = days(c.due, now);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if ((c.priority === "high" || c.starred) && d <= 7) return "flagged";
  if ((c.estimate ?? 0) >= 90 && d <= 5) return "big";
  return "ahead";
}

const ORDER: NextWhy[] = ["urgent", "today", "late", "tomorrow", "flagged", "big", "ahead"];

function reasonFor(why: NextWhy, c: NextCandidate, now: number): string {
  const est = c.estimate ? ` It takes ${aboutMinutes(c.estimate)}.` : "";
  const evening = new Date(now).getHours() >= 15;
  switch (why) {
    case "urgent":
      return c.estimate && c.estimate * 60_000 > c.due! - now ? "It's due soon and takes longer than the time left. Start now." : "It's due soon, so this one comes first.";
    case "today":
      return `Finishing it early leaves the rest of today free.${est}`;
    case "late":
      return "Turning it in now is the quickest win you have.";
    case "tomorrow":
      return evening ? "Finish it tonight and the morning stays easy." : `Doing it today keeps tomorrow light.${est}`;
    case "flagged":
      return `You ${c.priority === "high" ? "marked this high priority" : "starred this"}, so it goes first.`;
    case "big":
      return `A big one (${aboutMinutes(c.estimate!)}). Starting today splits it across a few days.`;
    case "ahead":
      return `Nothing is due today. Getting ahead on this means a calmer ${weekday.format(new Date(c.due!))}.`;
  }
}

function whenFor(c: NextCandidate, now: number) {
  if (c.due === null) return "";
  if (c.due <= now) {
    const d = days(now, c.due);
    return d <= 0 ? "late" : d === 1 ? "1 day late" : `${d} days late`;
  }
  return untilLabel(c.due - now, c.due, now);
}

export function rankNext(cands: NextCandidate[], now = Date.now()): NextPick[] {
  const out: { pick: NextPick; rank: number; key: number }[] = [];
  for (const c of cands) {
    const why = classify(c, now);
    if (!why) continue;
    const left = c.due !== null ? c.due - now : Infinity;
    const tone = why === "late" || left < 3 * HOUR ? "danger" : left < DAY ? "warning" : "calm";
    out.push({ pick: { item: c, why, reason: reasonFor(why, c, now), when: whenFor(c, now), tone }, rank: ORDER.indexOf(why), key: why === "late" ? -(c.due ?? 0) : (c.due ?? Infinity) });
  }
  out.sort((a, b) => a.rank - b.rank || a.key - b.key || a.pick.item.title.localeCompare(b.pick.item.title));
  let late = 0;
  return out.filter((o) => o.pick.why !== "late" || late++ === 0).map((o) => o.pick);
}

export function candidates(assignments: Assignment[], tasks: Task[], estimates: Record<string, number> = {}): NextCandidate[] {
  const out: NextCandidate[] = [];
  for (const a of assignments) {
    if (a.hidden || a.status === "completed" || a.status === "excused") continue;
    out.push({
      kind: "assignment",
      id: a.id,
      title: a.name,
      course: a.course?.name ?? null,
      color: a.course?.color ?? null,
      due: a.dueAt ? new Date(a.dueAt).getTime() : null,
      turnIn: a.submissionTypes.some((s) => s === "online_upload" || s === "online_text_entry" || s === "online_url"),
      starred: false,
      priority: a.priority,
      estimate: estimates[a.id] ?? null,
      missing: a.status === "missing" || a.status === "overdue",
    });
  }
  for (const k of tasks) {
    if (k.completed) continue;
    const due = k.dueAt ? new Date(k.dueAt).getTime() : null;
    out.push({ kind: "task", id: k.id, title: k.title, course: null, color: null, due, turnIn: false, starred: false, priority: k.priority, estimate: null, missing: due !== null && due < Date.now() });
  }
  return out;
}
