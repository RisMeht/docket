/** Honest focus: the browser counts only active seconds, and the server caps
 * what it accepts so a script or an all-night tab can't inflate focus. */
export const FOCUS_REQUEST_MAX = 120;
export const FOCUS_DAILY_MAX = 180;
const KEEP_DAYS = 14;

export type FocusLog = Record<string, number>;

/** How many of `minutes` count today, and the updated log (old days pruned). */
export function capFocus(log: FocusLog | undefined, day: string, minutes: number): { allowed: number; log: FocusLog } {
  const want = Math.max(0, Math.min(FOCUS_REQUEST_MAX, Math.floor(minutes)));
  const used = log?.[day] ?? 0;
  const allowed = Math.max(0, Math.min(want, FOCUS_DAILY_MAX - used));
  const days = Object.keys(log ?? {}).filter((d) => d !== day).sort().slice(-(KEEP_DAYS - 1));
  const next: FocusLog = {};
  for (const d of days) next[d] = log![d];
  next[day] = used + allowed;
  return { allowed, log: next };
}
