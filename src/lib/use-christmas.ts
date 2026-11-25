"use client";

import { useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { useMe } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { holidayOn } from "@/lib/rewards/holiday";
import { holidayPreviewHost } from "@/lib/holiday-preview-client";

/**
 * Christmas mode: on by default while the holidays are on (Dec 1 to Jan 4,
 * earlier for previews), for everyone, Rewards or not. One switch turns it
 * off (rewards prefs `xmas: false`).
 */
export function useChristmas() {
  const r = useRewards();
  const { data: me } = useMe();
  const today = DateTime.now().toISODate()!;
  // The server can't see the host, so the first (hydrating) render says
  // "no preview" on both sides; the real answer follows right after.
  const host = useSyncExternalStore(noop, holidayPreviewHost, () => false);
  const preview = !!me?.user?.isAdmin || host;
  const season = holidayOn(today, preview);
  const on = season && r.prefs.xmas !== false;
  return {
    season,
    on,
    /** The Christmas Eve background is showing (instead of their own). */
    scene: on && r.prefs.xmasScene !== false,
    /** Jingle bells on check-off (when no sound of their own is equipped). */
    sound: on && r.prefs.xmasSound !== false,
    snow: r.prefs.snow ?? on,
    set: (v: boolean) => r.setPrefs({ xmas: v }),
    setScene: (v: boolean) => r.setPrefs({ xmasScene: v }),
    setSound: (v: boolean) => r.setPrefs({ xmasSound: v }),
    setSnow: (v: boolean) => r.setSnow(v),
  };
}

const noop = () => () => {};

/** Days until a yyyy-mm-dd, counting from today (0 = today). */
export function daysUntil(day: string): number {
  return Math.round(DateTime.fromISO(day).diff(DateTime.now().startOf("day"), "days").days);
}
