"use client";

import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";

/** Today shows at most one banner at a time (3.20.0). The rest wait in a
 * small "More" row under it. Lower rank wins. */
export const BANNERS = {
  connect: { rank: 0, label: "Connect Canvas" },
  wellbeing: { rank: 1, label: "A note for you" },
  sunday: { rank: 2, label: "Your week ahead" },
  holiday: { rank: 3, label: "Holiday event" },
  invite: { rank: 4, label: "Invite a classmate" },
  install: { rank: 5, label: "Add to Home Screen" },
  push: { rank: 6, label: "Turn on reminders" },
} as const;
export type BannerKey = keyof typeof BANNERS;

/** Until when the More row is put away (epoch ms of the next midnight on
 * this device). Mirrored to a boot cookie, so the server draws it right. */
export const MORE_HIDDEN_KEY = "docket-today-more-hidden";
export function moreHidden(raw: string | null, now: number): boolean {
  const until = Number(raw);
  return Number.isFinite(until) && until > now;
}

type State = { active: Set<BannerKey>; current: BannerKey | null; since: number; expanded: boolean };

export function best(keys: Iterable<BannerKey>): BannerKey | null {
  let top: BannerKey | null = null;
  for (const k of keys) if (!top || BANNERS[k].rank < BANNERS[top].rank) top = k;
  return top;
}

/** Pure step for a banner arriving. The banner already on screen keeps its
 * place, so one that loads later never pushes it off (that moved the whole
 * page); a late one waits in the More row. Exported for tests. */
export function arrive(s: State, key: BannerKey, now: number): State {
  const active = new Set(s.active).add(key);
  if (!s.current || !s.active.has(s.current)) return { ...s, active, current: key, since: now };
  return { ...s, active };
}

/** Pure step for a banner going away (dismissed, done): the next one in
 * rank order takes its place. */
export function leave(s: State, key: BannerKey, now: number): State {
  const active = new Set(s.active);
  active.delete(key);
  // Leaving Today (everything unmounts) starts the next visit collapsed.
  if (!active.size) return { ...s, active, current: null, expanded: false };
  if (s.current !== key) return { ...s, active };
  return { ...s, active, current: best(active), since: now };
}

/** Per-Today claim, made while rendering. Banners render in rank order (see
 * today-client), so the first one that wants to show takes the place. The
 * server and the first client render take the same path with the same data,
 * so the page is drawn right from the first paint, with nothing to swap. */
export type BannerClaims = {
  /** First render: take the place if it's free (or already this one's). */
  claim: (key: BannerKey) => boolean;
  /** After mount: the place follows the store. */
  follow: (owner: BannerKey | null) => void;
  waiting: () => BannerKey[];
};
export function createBannerClaims(): BannerClaims {
  let owner: BannerKey | null = null;
  const waiting = new Set<BannerKey>();
  return {
    claim(key) {
      if (!owner || owner === key) {
        owner = key;
        waiting.delete(key);
        return true;
      }
      waiting.add(key);
      return false;
    },
    follow(next) {
      owner = next;
    },
    waiting: () => [...waiting].sort((a, b) => BANNERS[a].rank - BANNERS[b].rank),
  };
}
export const BannerScope = createContext<BannerClaims | null>(null);

let state: State = { active: new Set(), current: null, since: 0, expanded: false };
let version = 0;
const listeners = new Set<() => void>();
function set(next: State) {
  state = next;
  version++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snap = () => version;
// The server knows nothing about the others: each banner it draws shows. Only
// one at a time can be in the server's HTML (the nudges show one at a time,
// and there are none beside the Connect Canvas card), so this matches.
const serverSnap = () => -1;

export function expandBanners() {
  set({ ...state, expanded: true });
}

/** Call in a banner with whether it wants to show; render it only if this
 * returns true. */
export function useBannerTurn(key: BannerKey, on: boolean): boolean {
  const claims = useContext(BannerScope);
  const v = useSyncExternalStore(subscribe, snap, serverSnap);
  useLayoutEffect(() => {
    if (!on) return;
    set(arrive(state, key, performance.now()));
    claims?.follow(state.current);
    return () => {
      set(leave(state, key, performance.now()));
      claims?.follow(state.current);
    };
  }, [key, on, claims]);
  if (!on) return false;
  if (v !== -1 && state.expanded) return true;
  if (v === -1 || !state.active.has(key)) {
    // First render (server, hydration, or just turned on): claim in render order.
    return claims ? claims.claim(key) : true;
  }
  return state.current === key;
}

/** What's waiting in the More row. */
export function useWaitingBanners(): BannerKey[] {
  const claims = useContext(BannerScope);
  const v = useSyncExternalStore(subscribe, snap, serverSnap);
  // Server and hydration: the banners that rendered above this one and lost
  // the claim (the More row renders after them), so it's in the first paint.
  if (v === -1) return claims ? claims.waiting() : [];
  if (state.expanded) return [];
  return [...state.active].filter((k) => k !== state.current).sort((a, b) => BANNERS[a].rank - BANNERS[b].rank);
}
