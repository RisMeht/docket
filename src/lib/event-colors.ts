"use client";

import { useMemo, useSyncExternalStore } from "react";

/*
 * Colors the student picked for calendar events, by event name — choosing a
 * color for "Chemistry A - Block 8" colors every Chemistry class that week
 * and after. Kept in this browser.
 */

const KEY = "docket-event-colors";
const listeners = new Set<() => void>();
let cache: string | null = null;

function read(): string {
  if (cache !== null) return cache;
  try {
    cache = localStorage.getItem(KEY) ?? "{}";
  } catch {
    cache = "{}";
  }
  return cache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export const eventColorKey = (title: string) => title.trim().toLowerCase().replace(/\s+/g, " ");

export function useEventColors(): Record<string, string> {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  return useMemo(() => {
    try {
      return JSON.parse(raw) as Record<string, string>;
    } catch {
      return {};
    }
  }, [raw]);
}

export function setEventColor(title: string, color: string | null) {
  const map = JSON.parse(read()) as Record<string, string>;
  const k = eventColorKey(title);
  if (color) map[k] = color;
  else delete map[k];
  cache = JSON.stringify(map);
  try {
    localStorage.setItem(KEY, cache);
  } catch {}
  listeners.forEach((l) => l());
}

const STOP = new Set(["block", "blocks", "the", "and", "for", "with", "fall", "spring", "summer", "winter", "class", "period", "section", "intensive"]);
const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));

/**
 * Which class an event belongs to, by name: "Chemistry A - Block 8" →
 * CHEM101, "Spanish 2A" → SPAN201A. Words match on their first four
 * letters, so "chemistry" finds "CHEM101" and "math" finds "Mathematics".
 */
export function matchCourse<T extends { name: string; courseCode: string | null }>(title: string, courses: T[]): T | null {
  const ev = words(title);
  if (!ev.length) return null;
  let best: T | null = null;
  let bestScore = 0;
  for (const c of courses) {
    const cw = words(`${c.name} ${c.courseCode ?? ""}`).map((w) => w.slice(0, 4));
    const hits = ev.filter((w) => cw.includes(w.slice(0, 4))).length;
    const score = hits / ev.length;
    if (hits > 0 && score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return bestScore >= 0.5 ? best : null;
}
