"use client";
import { useSyncExternalStore } from "react";

/**
 * The Calendar's display choices, remembered per device: which view, what
 * to show, and where assignments sit. Read through useSyncExternalStore so
 * the server render and the first client render agree.
 */
export type CalendarView = "day" | "week" | "month" | "list";
/** Where assignments go in Day and Week: the Due lane above the hours, or
 * blocks at their due time. "auto" = in the hours until a calendar is linked. */
export type DuePlacement = "auto" | "list" | "lane" | "grid";
/** Kinds of things the Show menu can turn off. Calendars are turned off by
 * name with a "cal:" prefix. */
export type ItemKind = "assignment" | "task" | "event" | "canvas" | "docket" | "plan";

export interface CalendarPrefs {
  view: CalendarView | null;
  dues: DuePlacement;
  off: string[];
  showDone: boolean;
  collapsedLanes: boolean;
}

const KEY = "docket-cal-prefs";
const DEFAULTS: CalendarPrefs = { view: null, dues: "auto", off: [], showDone: true, collapsedLanes: false };
const listeners = new Set<() => void>();
let cache: CalendarPrefs | null = null;
let raw: string | null = null;

function read(): CalendarPrefs {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // storage blocked: settings last until the page reloads
  }
  if (cache && text === raw) return cache;
  raw = text;
  try {
    const parsed = text ? (JSON.parse(text) as Partial<CalendarPrefs>) : {};
    cache = {
      view: parsed.view && ["day", "week", "month", "list"].includes(parsed.view) ? parsed.view : null,
      dues: parsed.dues && ["auto", "list", "lane", "grid"].includes(parsed.dues) ? parsed.dues : "auto",
      off: Array.isArray(parsed.off) ? parsed.off.filter((s): s is string => typeof s === "string").slice(0, 60) : [],
      showDone: parsed.showDone !== false,
      collapsedLanes: parsed.collapsedLanes === true,
    };
  } catch {
    cache = { ...DEFAULTS };
  }
  return cache;
}

export function setCalendarPrefs(patch: Partial<CalendarPrefs>) {
  const next = { ...read(), ...patch };
  const text = JSON.stringify(next);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    // storage blocked
  }
  cache = next;
  raw = text;
  listeners.forEach((l) => l());
}

export function toggleShown(key: string) {
  const { off } = read();
  setCalendarPrefs({ off: off.includes(key) ? off.filter((k) => k !== key) : [...off, key] });
}

export function useCalendarPrefs(): CalendarPrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => DEFAULTS
  );
}
