/**
 * Gentle wellbeing nudges, picked from data Docket already has. Pure, so it
 * is tested and the same rules run everywhere. Never diagnoses, never labels:
 * every nudge is one calm, dismissible suggestion, at most one a day.
 */
import type { WellbeingPrefs } from "@/lib/wellbeing-prefs";

export type NudgeKind = "focusBreak" | "lateNight" | "overload" | "lateWeek";
export type Nudge = { kind: NudgeKind; title: string; body: string };

/** A focus-break nudge stops being true once the run is this old. */
export const FOCUS_NUDGE_TTL_MS = 2 * 60 * 60_000;

export const FOCUS_NUDGE_MIN = 180;
export const OVERLOAD_COUNT = 6;
export const LATE_WEEK_COUNT = 3;

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * A check-off counts as late on a school night when it's between 12:30 AM
 * and 5 AM on a weekday morning (so Sunday to Thursday nights).
 * Returns the evening it belongs to (yesterday's date), or null.
 */
export function lateSchoolNight(at: Date): string | null {
  const mins = at.getHours() * 60 + at.getMinutes();
  if (mins < 30 || mins >= 5 * 60) return null;
  const dow = at.getDay(); // morning of: 1..5 = Mon..Fri
  if (dow < 1 || dow > 5) return null;
  const eve = new Date(at);
  eve.setDate(eve.getDate() - 1);
  return dayKey(eve);
}

/** Late nights in the 7 days up to `today`. */
export function lateNightsThisWeek(lateDays: string[], today: string): number {
  const end = new Date(`${today}T12:00:00Z`).getTime();
  return new Set(lateDays.filter((d) => {
    const t = new Date(`${d}T12:00:00Z`).getTime();
    return t <= end && end - t < 7 * 86_400_000;
  })).size;
}

export type NudgeInput = {
  now: Date;
  prefs: WellbeingPrefs;
  /** Minutes of focus without a 10+ minute break. */
  focusMinutes: number;
  /** Things not done yet, due in the next 24 hours. */
  dueSoon: number;
};

/** The one nudge to show now, or null. Overload first (it's the most
 * useful), then a late night, a long focus run, then a late week. */
export function pickNudge({ now, prefs, focusMinutes, dueSoon }: NudgeInput): Nudge | null {
  const today = dayKey(now);
  if (prefs.nudgeDay === today) return null;
  if (prefs.overload && dueSoon >= OVERLOAD_COUNT) {
    return { kind: "overload", title: `${dueSoon} things are due in the next day`, body: "That's a lot at once. A quick plan makes it smaller, and asking for a bit more time is normal." };
  }
  if (prefs.lateNight && lateSchoolNight(now)) {
    return { kind: "lateNight", title: "It's late on a school night", body: "Sleep is when today's learning sticks. If it can wait, it'll be easier in the morning." };
  }
  if (prefs.focusBreak && focusMinutes >= FOCUS_NUDGE_MIN) {
    const h = Math.floor(focusMinutes / 60);
    return { kind: "focusBreak", title: `You've been at it for ${h} hour${h === 1 ? "" : "s"}`, body: "A 10-minute break helps you remember more." };
  }
  if (prefs.lateWeek && lateNightsThisWeek(prefs.lateDays, today) >= LATE_WEEK_COUNT) {
    return { kind: "lateWeek", title: "A few late nights this week", body: "Want to plan tonight so you can stop a little earlier?" };
  }
  return null;
}

/**
 * Whether a nudge picked earlier still describes right now. Today keeps the
 * day's nudge until it's dismissed, but some are only true for a while: "It's
 * late on a school night" picked at 1 AM must not still be there at 10:30 AM.
 * `now` is the student's wall clock (local fields in their time zone).
 */
export function nudgeIsCurrent(nudge: { kind: string; at?: number | null }, now: Date, nowMs: number): boolean {
  switch (nudge.kind) {
    case "lateNight": return lateSchoolNight(now) !== null;
    case "focusBreak": return typeof nudge.at === "number" && nowMs - nudge.at >= 0 && nowMs - nudge.at < FOCUS_NUDGE_TTL_MS;
    case "overload":
    case "lateWeek": return true;
    default: return false;
  }
}

/** The student's wall clock as a Date whose local fields are `tz`'s, so the
 * same rules give the same answer on the server and in the browser. An
 * unknown zone gives null: better no time-based nudge than a wrong one. */
export function wallClockIn(ms: number, tz: string | null | undefined): Date | null {
  if (!tz) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return new Date(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  } catch {
    return null;
  }
}

/** A kind reply to the evening check-in. Never a label, never advice-heavy. */
export function moodReply(mood: 1 | 2 | 3 | 4 | 5): { text: string; offerPlan: boolean } {
  switch (mood) {
    case 1: return { text: "Sorry today was rough. You don't have to fix it tonight. Want help making tomorrow lighter?", offerPlan: true };
    case 2: return { text: "Thanks for checking in. Some days are just heavy. A small plan for tomorrow can help.", offerPlan: true };
    case 3: return { text: "A steady day counts. Rest well.", offerPlan: false };
    case 4: return { text: "Nice. Hope the evening stays good.", offerPlan: false };
    default: return { text: "Love that. Enjoy it.", offerPlan: false };
  }
}

/**
 * Words that may mean a student is in crisis. Matching shows a caring card
 * with real help (988, Crisis Text Line, a trusted adult); it never blocks
 * the chat. Leans toward showing it: a false positive costs a kind card.
 */
const CRISIS = [
  /\bkill(ing)?\s+my\s*self\b/i,
  /\bsuicid(e|al)\b/i,
  /\bend(ing)?\s+(it\s+all|my\s+life)\b/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bwanna\s+die\b/i,
  /\b(don'?t|do\s+not)\s+want\s+to\s+(be\s+alive|live|exist|be\s+here\s+anymore)\b/i,
  /\b(hurt|harm|cut)(ing)?\s+my\s*self\b/i,
  /\bself[-\s]?harm/i,
  /\bno\s+(reason|point)\s+(to|in)\s+liv/i,
  /\bbetter\s+off\s+(without\s+me|dead)\b/i,
  /\bcan'?t\s+go\s+on\b/i,
];

export function crisisSignal(text: string): boolean {
  return CRISIS.some((r) => r.test(text));
}

/** The assistant's own rule for it, added to its instructions. */
export const CRISIS_INSTRUCTION =
  "SAFETY: if the student sounds like they might be in crisis or thinking about hurting themselves (even said as a joke, or mixed in with homework), stop the school help and respond with warmth first: say you're glad they told you and that they deserve support. Never diagnose or label. Give real help: in the US they can call or text 988 (Suicide & Crisis Lifeline) any time, or text HOME to 741741 (Crisis Text Line); if they're in immediate danger, call 911. Gently suggest talking to a trusted adult or their school counselor today. Keep it short and human, then ask if they want to keep talking.";
