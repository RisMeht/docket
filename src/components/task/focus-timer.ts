"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * One focus timer at a time, kept in localStorage so it survives closing
 * the task window or reloading. A session can have a length (25 minutes,
 * or "until the estimate"); it counts down to it. Stopping logs the whole
 * minutes on the task (PATCH addFocusMinutes), never more than the length.
 */
const KEY = "docket-focus";
const EVENT = "docket:focus";

type Focus = { taskId: string; startedAt: number; targetSec?: number | null } | null;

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
  const running = focus?.taskId === taskId ? focus.startedAt : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (running === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return running === null ? null : Math.max(0, Math.floor((now - running) / 1000));
}

function write(f: Focus) {
  try {
    if (f) localStorage.setItem(KEY, JSON.stringify(f));
    else localStorage.removeItem(KEY);
  } catch {
    // private mode: the timer just won't survive a reload
  }
  window.dispatchEvent(new Event(EVENT));
}

async function logMinutes(taskId: string, startedAt: number, targetSec?: number | null) {
  const secs = (Date.now() - startedAt) / 1000;
  const minutes = Math.round((targetSec ? Math.min(secs, targetSec) : secs) / 60);
  if (minutes < 1) return 0;
  await fetch(`/api/tasks/${taskId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ addFocusMinutes: Math.min(minutes, 600) }) }).catch(() => {});
  return minutes;
}

/** Starts focusing on a task (stopping and logging any other one first). */
export async function startFocus(taskId: string, targetSec?: number | null) {
  const current = read();
  if (current && current.taskId !== taskId) await logMinutes(current.taskId, current.startedAt, current.targetSec);
  write({ taskId, startedAt: Date.now(), targetSec: targetSec ?? null });
}

/** Stops the timer; returns the minutes logged. */
export async function stopFocus(): Promise<number> {
  const current = read();
  write(null);
  return current ? logMinutes(current.taskId, current.startedAt, current.targetSec) : 0;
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
