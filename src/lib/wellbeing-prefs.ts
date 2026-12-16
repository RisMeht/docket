"use client";
import { useBootValue } from "@/components/boot-provider";
import { useSyncExternalStore } from "react";
import { dayKey, lateSchoolNight } from "@/lib/wellbeing";

/**
 * Wellbeing settings and the private bits that go with them (when the last
 * nudge showed, the evening check-ins). Kept on this device only, in
 * localStorage: never sent to the server, never in analytics.
 */
export type Mood = 1 | 2 | 3 | 4 | 5;
export type WellbeingPrefs = {
  /** Daily quote under the greeting on Today. */
  quote: boolean;
  /** Gentle nudges. */
  focusBreak: boolean;
  lateNight: boolean;
  overload: boolean;
  lateWeek: boolean;
  /** Evening mood check-in (off until the student turns it on). */
  mood: boolean;
  /** Sunday reset: a one-minute look at the week ahead on Sunday evenings (3.22.0). */
  sundayReset: boolean;
  /** The Sunday (YYYY-MM-DD) it was put away, so it shows once a week. */
  resetDay: string | null;
  /** Day (YYYY-MM-DD) a nudge last showed, so there's at most one a day. */
  nudgeDay: string | null;
  /** Today's nudge, kept so it stays put until dismissed. */
  nudge: { kind: string; title: string; body: string; done: boolean; at?: number | null } | null;
  /** Late check-offs (after 12:30 AM on a school night), by day, last 7 days. */
  lateDays: string[];
  /** Evening check-ins, last 7 days only. */
  moods: { day: string; mood: Mood }[];
};

export const WELLBEING_KEY = "docket-wellbeing";
export const DEFAULT_WELLBEING: WellbeingPrefs = { quote: false, focusBreak: true, lateNight: true, overload: true, lateWeek: true, mood: false, sundayReset: true, resetDay: null, nudgeDay: null, nudge: null, lateDays: [], moods: [] };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEEP_DAYS = 7;

/** Keep only the last 7 days of private history. */
export function trimDays<T>(list: T[], dayOf: (x: T) => string, today: string): T[] {
  const cut = new Date(`${today}T12:00:00Z`).getTime() - (KEEP_DAYS - 1) * 86_400_000;
  return list.filter((x) => DAY.test(dayOf(x)) && new Date(`${dayOf(x)}T12:00:00Z`).getTime() >= cut);
}

export function parseWellbeing(raw: string | null): WellbeingPrefs {
  let v: Record<string, unknown> = {};
  try {
    const p = JSON.parse(raw ?? "{}");
    if (p && typeof p === "object" && !Array.isArray(p)) v = p;
  } catch { /* corrupt: defaults */ }
  const bool = (k: keyof WellbeingPrefs) => (typeof v[k] === "boolean" ? (v[k] as boolean) : (DEFAULT_WELLBEING[k] as boolean));
  return {
    quote: bool("quote"),
    focusBreak: bool("focusBreak"),
    lateNight: bool("lateNight"),
    overload: bool("overload"),
    lateWeek: bool("lateWeek"),
    mood: bool("mood"),
    sundayReset: bool("sundayReset"),
    resetDay: typeof v.resetDay === "string" && DAY.test(v.resetDay) ? v.resetDay : null,
    nudgeDay: typeof v.nudgeDay === "string" && DAY.test(v.nudgeDay) ? v.nudgeDay : null,
    nudge: v.nudge && typeof v.nudge === "object" && typeof (v.nudge as { kind?: unknown }).kind === "string" && typeof (v.nudge as { title?: unknown }).title === "string" && typeof (v.nudge as { body?: unknown }).body === "string"
      ? { kind: (v.nudge as { kind: string }).kind, title: (v.nudge as { title: string }).title, body: (v.nudge as { body: string }).body, done: (v.nudge as { done?: unknown }).done === true, at: typeof (v.nudge as { at?: unknown }).at === "number" ? (v.nudge as { at: number }).at : null }
      : null,
    lateDays: Array.isArray(v.lateDays) ? [...new Set(v.lateDays.filter((d): d is string => typeof d === "string" && DAY.test(d)))].slice(-14) : [],
    moods: Array.isArray(v.moods)
      ? v.moods.filter((m): m is { day: string; mood: Mood } => !!m && typeof m === "object" && typeof (m as { day?: unknown }).day === "string" && [1, 2, 3, 4, 5].includes((m as { mood?: unknown }).mood as number)).slice(-14)
      : [],
  };
}

let cached: WellbeingPrefs | null = null;
const listeners = new Set<() => void>();
function read(): WellbeingPrefs {
  if (cached) return cached;
  try { cached = parseWellbeing(localStorage.getItem(WELLBEING_KEY)); } catch { cached = { ...DEFAULT_WELLBEING }; }
  return cached;
}
function onStorage(e: StorageEvent) {
  if (e.key !== WELLBEING_KEY && e.key !== null) return;
  cached = null;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

export function setWellbeing(patch: Partial<WellbeingPrefs> | ((cur: WellbeingPrefs) => Partial<WellbeingPrefs>)) {
  const cur = read();
  const next = parseWellbeing(JSON.stringify({ ...cur, ...(typeof patch === "function" ? patch(cur) : patch) }));
  cached = next;
  try { localStorage.setItem(WELLBEING_KEY, JSON.stringify(next)); } catch { /* still applies for this visit */ }
  listeners.forEach((l) => l());
}

export function useWellbeing(): [WellbeingPrefs, typeof setWellbeing] {
  const boot = useBootValue(WELLBEING_KEY, parseWellbeing);
  return [useSyncExternalStore(subscribe, read, () => boot), setWellbeing];
}

/** Read outside React (event handlers). */
export const wellbeingNow = read;

/** Remember a check-off after 12:30 AM on a school night (private, 7 days). */
export function noteCheckOff(at = new Date()) {
  const eve = lateSchoolNight(at);
  if (!eve) return;
  setWellbeing((cur) => ({ lateDays: trimDays([...cur.lateDays.filter((d) => d !== eve), eve], (d) => d, dayKey(at)) }));
}
