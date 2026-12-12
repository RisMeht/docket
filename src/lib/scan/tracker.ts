/*
 * Steadies the live page outline. Raw detections jitter a few pixels every
 * frame, miss a frame now and then and sometimes jump to the desk edge for
 * one frame, so the outline twitched, vanished and the "Hold still" timer
 * kept restarting. The tracker:
 *  - shows a page only after 2 agreeing frames (no flashes from noise);
 *  - smooths corners (more when they barely move, less when you move);
 *  - keeps the outline through short misses (up to LOST_MS);
 *  - ignores a one-off jump, and follows one that lasts 3 frames;
 *  - judges "still" against where the hold started (within STILL of the
 *    frame's diagonal), not frame to frame, so normal hand shake counts.
 * Pure, so it's tested.
 */
import type { Quad } from "@/lib/scan/geometry";

export const LOST_MS = 450;
const AGREE = 0.06; // of the diagonal: two first frames that agree
const JUMP = 0.12; // a jump bigger than this is suspicious
const STILL = 0.035; // movement allowed while holding still

export type Tracker = {
  quad: Quad | null;
  lastSeen: number;
  streak: number;
  pending: Quad | null;
  pendingN: number;
  jumps: number;
  anchor: Quad | null;
  stillSince: number;
};

export const newTracker = (): Tracker => ({ quad: null, lastSeen: 0, streak: 0, pending: null, pendingN: 0, jumps: 0, anchor: null, stillSince: 0 });

/** The largest distance any corner moved. */
export function cornerShift(a: Quad, b: Quad): number {
  let m = 0;
  for (let i = 0; i < 4; i++) m = Math.max(m, Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y));
  return m;
}

const mix = (a: Quad, b: Quad, t: number): Quad => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t })) as Quad;

export function track(t: Tracker, raw: Quad | null, now: number, diag: number): Tracker {
  if (!raw) {
    if (t.quad && now - t.lastSeen < LOST_MS) return t; // coast through a miss
    return { ...newTracker() };
  }
  if (!t.quad) {
    const agrees = !!t.pending && cornerShift(t.pending, raw) < AGREE * diag;
    const pendingN = agrees ? t.pendingN + 1 : 1;
    if (pendingN < 2) return { ...t, pending: raw, pendingN, lastSeen: now };
    return { ...newTracker(), quad: raw, lastSeen: now, streak: 1, anchor: raw, stillSince: now };
  }
  const d = cornerShift(t.quad, raw);
  let quad: Quad;
  let jumps = 0;
  if (d > JUMP * diag) {
    jumps = t.jumps + 1;
    if (jumps < 3) return { ...t, jumps, lastSeen: now }; // a one-off: ignore it
    quad = raw; // it really moved
    return { ...t, quad, jumps: 0, lastSeen: now, streak: 1, anchor: quad, stillSince: now };
  }
  // Heavy smoothing for jitter, lighter when the page is really moving.
  const alpha = d < 0.015 * diag ? 0.22 : d < 0.05 * diag ? 0.45 : 0.7;
  quad = mix(t.quad, raw, alpha);
  const moved = !t.anchor || cornerShift(t.anchor, quad) > STILL * diag;
  return {
    ...t,
    quad,
    jumps,
    lastSeen: now,
    streak: t.streak + 1,
    anchor: moved ? quad : t.anchor,
    stillSince: moved ? now : t.stillSince,
  };
}

/** Sure enough to show a solid outline and start the hold. */
export const locked = (t: Tracker) => !!t.quad && t.streak >= 3;
/** How long the page has been held still (ms), 0 when not locked. */
export const stillFor = (t: Tracker, now: number) => (locked(t) ? now - t.stillSince : 0);
