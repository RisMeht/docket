"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * One focus timer at a time, kept in localStorage so it survives closing
 * the task window or reloading. A session can have a length (25 minutes,
 * or "until the estimate"); it counts down to it. Stopping logs the whole
 * minutes on the task (PATCH addFocusMinutes), never more than the length.
 *
 * Honest focus (Dec 2026): only active time counts. A second is counted
 * while Docket's tab is visible and there was some input (a key, a tap, a
 * scroll, the mouse) in the last IDLE_MS. A timer left running in a
 * background tab, a closed laptop or an idle screen adds nothing. The
 * server also caps focus at 180 minutes a day (lib/rewards/focus-cap.ts).
 */
const KEY = "docket-focus";
const EVENT = "docket:focus";

type Focus = { taskId: string; startedAt: number; targetSec?: number | null; activeMs?: number; lastTick?: number } | null;

/** No input for this long and the time stops counting. */
export const IDLE_MS = 5 * 60_000;
/** The longest gap one tick may count (a tab that was asleep counts nothing). */
const MAX_TICK_MS = 15_000;
let lastInput = Date.now();
/** Is the student here right now? Visible tab and recent input. */
export function isActiveNow(now = Date.now()): boolean {
  if (typeof document === "undefined") return false;
  return document.visibilityState === "visible" && now - lastInput < IDLE_MS;
}
/** Adds the active time since the last tick (pure, for tests). */
export function tickActive(f: NonNullable<Focus>, now: number, active: boolean): NonNullable<Focus> {
  const last = f.lastTick ?? f.startedAt;
  const gap = Math.max(0, now - last);
  const add = active ? Math.min(gap, MAX_TICK_MS) : 0;
  return { ...f, activeMs: (f.activeMs ?? 0) + add, lastTick: now };
}
/** Active seconds so far (a timer from before honest focus counts its wall time). */
export function activeSeconds(f: NonNullable<Focus>, now = Date.now()): number {
  if (f.activeMs === undefined) return Math.max(0, Math.floor((now - f.startedAt) / 1000));
  const live = isActiveNow(now) ? Math.min(Math.max(0, now - (f.lastTick ?? now)), MAX_TICK_MS) : 0;
  return Math.floor((f.activeMs + live) / 1000);
}

let tracker: ReturnType<typeof setInterval> | null = null;
/** Starts listening for input (idempotent). The focus room calls it too. */
export function ensureTracker() {
  if (tracker || typeof window === "undefined") return;
  const mark = () => { lastInput = Date.now(); };
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"]) window.addEventListener(ev, mark, { passive: true, capture: true });
  const tick = () => {
    const f = read();
    if (!f) return;
    write(tickActive(f, Date.now(), isActiveNow()), false);
  };
  document.addEventListener("visibilitychange", tick);
  tracker = setInterval(tick, 5_000);
}

function read(): Focus {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Focus) : null;
  } catch {
    return null;
  }
}

let cached: { raw: string | null; value: Focus } = { raw: null, value: null };
function snapshot(): Focus {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== cached.raw) cached = { raw, value: read() };
  return cached.value;
}

function subscribe(cb: () => void) {
  ensureTracker();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useFocus(): Focus {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** Seconds elapsed on the running timer for this task, ticking. */
export function useFocusElapsed(taskId: string): number | null {
  const focus = useFocus();
  const running = focus?.taskId === taskId ? focus : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (running === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return running === null ? null : activeSeconds(running, now);
}

function write(f: Focus, notify = true) {
  try {
    if (f) localStorage.setItem(KEY, JSON.stringify(f));
    else localStorage.removeItem(KEY);
  } catch {
    // private mode: the timer just won't survive a reload
  }
  if (notify) window.dispatchEvent(new Event(EVENT));
}

async function logMinutes(f: NonNullable<Focus>) {
  const { taskId, targetSec } = f;
  const secs = activeSeconds(tickActive(f, Date.now(), isActiveNow()));
  const minutes = Math.round((targetSec ? Math.min(secs, targetSec) : secs) / 60);
  if (minutes < 1) return 0;
  await fetch(`/api/tasks/${taskId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ addFocusMinutes: Math.min(minutes, 120) }) }).catch(() => {});
  // What the toast says matches what the server takes per session.
  return Math.min(minutes, 120);
}

/** Starts focusing on a task (stopping and logging any other one first). */
export async function startFocus(taskId: string, targetSec?: number | null) {
  const current = read();
  if (current && current.taskId !== taskId) await logMinutes(current);
  const now = Date.now();
  lastInput = now;
  ensureTracker();
  write({ taskId, startedAt: now, targetSec: targetSec ?? null, activeMs: 0, lastTick: now });
}

/** Stops the timer; returns the minutes logged. */
export async function stopFocus(): Promise<number> {
  const current = read();
  write(null);
  return current ? logMinutes(current) : 0;
}

export function formatClock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h}h ${min % 60}m` : `${h}h`;
}
