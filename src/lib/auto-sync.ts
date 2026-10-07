/**
 * When the open app syncs Canvas by itself. Server CPU is the scarce thing
 * (Vercel Hobby allows 4 hours a month across everyone), and a sync is the
 * heaviest request Docket has, so background syncing is deliberately rare:
 *
 * - a light sync (assignments, grades) at most every 15 minutes,
 * - a full sync (announcements, people, files, modules...) at most every 3 hours,
 * - only while the student has actually touched the page in the last 10 minutes,
 * - shared across tabs via localStorage, so five open tabs sync once.
 *
 * Manual syncs (the sync button, pull to refresh, Settings) skip all of this.
 */
export const LIGHT_EVERY_MS = 15 * 60_000;
export const FULL_EVERY_MS = 3 * 3600_000;
export const IDLE_AFTER_MS = 10 * 60_000;

export type AutoSyncKind = "full" | "light" | null;

export function pickAutoSync({ now, lastInput, lightAt, fullAt }: { now: number; lastInput: number; lightAt: number; fullAt: number }): AutoSyncKind {
  if (now - lastInput > IDLE_AFTER_MS) return null;
  if (now - fullAt >= FULL_EVERY_MS) return "full";
  if (now - Math.max(lightAt, fullAt) >= LIGHT_EVERY_MS) return "light";
  return null;
}

const KEYS = { light: "docket-sync-light-at", full: "docket-sync-full-at" } as const;

export function readSyncTimes(): { lightAt: number; fullAt: number } {
  try {
    return { lightAt: Number(localStorage.getItem(KEYS.light)) || 0, fullAt: Number(localStorage.getItem(KEYS.full)) || 0 };
  } catch {
    return { lightAt: 0, fullAt: 0 };
  }
}

export function markSynced(kind: "full" | "light", at = Date.now()) {
  try {
    localStorage.setItem(KEYS[kind], String(at));
  } catch {
    // private mode: the server-side throttle still applies
  }
}

/** Server side: an automatic sync is skipped if any sync finished this
 * recently. Manual syncs pass ?force=1. */
export const SERVER_MIN_GAP_MS = 5 * 60_000;
