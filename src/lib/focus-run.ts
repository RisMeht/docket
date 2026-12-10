"use client";
/**
 * How long the student has focused without a real break (10+ minutes away),
 * for the "take a break" nudge. Counted from the focus timer's active
 * seconds; kept on this device only.
 */
const KEY = "docket-focus-run";
const GAP_MS = 10 * 60_000;
let run: { start: number; last: number } | null = null;
let wrote = 0;

function load() {
  if (run) return run;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v.start === "number" && typeof v.last === "number") run = v;
  } catch { /* none */ }
  return run;
}

/** Call once per active focus second. */
export function noteFocusSecond(now = Date.now()) {
  const r = load();
  run = !r || now - r.last > GAP_MS ? { start: now, last: now } : { start: r.start, last: now };
  if (now - wrote > 30_000) {
    wrote = now;
    try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* fine */ }
  }
}

/** Minutes focused since the last 10+ minute break (0 if on a break now). */
export function focusRunMinutes(now = Date.now()): number {
  const r = load();
  if (!r || now - r.last > GAP_MS) return 0;
  return Math.floor((r.last - r.start) / 60_000);
}

/** A break was taken (from the nudge): start counting again. */
export function resetFocusRun() {
  run = null;
  try { localStorage.removeItem(KEY); } catch { /* fine */ }
}
