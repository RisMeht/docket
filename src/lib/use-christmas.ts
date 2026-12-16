"use client";

import { useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { useMe } from "@/lib/hooks";
import { useRewardPrefs } from "@/lib/use-fun";
import { holidayOn } from "@/lib/rewards/holiday";
import { holidayPreviewHost } from "@/lib/holiday-preview-client";
import { useBootEnv, useBootRaw } from "@/components/boot-provider";

/**
 * Christmas mode: part of Fun (lib/fun-mode.ts). On by default while the
 * holidays are on (Dec 1 to Jan 4, earlier for previews) for Fun accounts,
 * never in Simple. One switch turns it
 * off (rewards prefs `xmas: false`). Snow, the string lights and the Santa
 * hat come with it; the Christmas Eve background is off unless the student
 * turned it on (`xmasScene: true`). A saved choice always wins.
 */
export function useChristmas() {
  const r = useRewardPrefs();
  const { data: me } = useMe();
  const today = DateTime.now().toISODate()!;
  // The server can't see the host, so the first (hydrating) render says
  // "no preview" on both sides; the real answer follows right after.
  const bootEnv = useBootEnv();
  const host = useSyncExternalStore(noop, holidayPreviewHost, () => bootEnv.previewHost);
  const preview = !!me?.user?.isAdmin || host;
  const season = holidayOn(today, preview);
  // Until their saved settings arrive, go by what this browser last saw
  // (ChristmasMode keeps it). Guessing "on" painted Christmas Eve over the
  // student's own theme on every reload until the server answered.
  const bootXmas = useBootRaw("docket-xmas");
  const bootOld = useBootRaw("docket-xmas-scene");
  const bootX = bootXmas ?? bootOld;
  const bootScene = useBootRaw(XMAS_SCENE_KEY);
  const serverCache = bootX === null && bootScene === null ? "" : (bootX ?? "0") + (bootScene ?? "0");
  const cached = useSyncExternalStore(noop, readCache, () => serverCache);
  const on = season && (r.loaded ? r.fun && r.prefs.xmas !== false : cached[0] === "1");
  const scene = r.loaded ? on && r.prefs.xmasScene === true : on && cached[1] === "1";
  return {
    season,
    on,
    /** Their saved settings have arrived (ChristmasMode only remembers those). */
    loaded: r.loaded,
    /** False only during hydration, before even the remembered answer is read. */
    known: r.loaded || cached !== "",
    /** The Christmas Eve background is showing (instead of their own). */
    scene,
    /** Jingle bells on check-off (when no sound of their own is equipped). */
    sound: on && r.prefs.xmasSound !== false,
    snow: r.fun && (r.prefs.snow ?? on),
    set: (v: boolean) => r.setPrefs({ xmas: v }),
    setScene: (v: boolean) => r.setPrefs({ xmasScene: v }),
    setSound: (v: boolean) => r.setPrefs({ xmasSound: v }),
    setSnow: (v: boolean) => r.setSnow(v),
  };
}

const noop = () => () => {};
/** The background as last shown, for the first frame (theme-provider's boot
 * script reads it too). "-v2" since the background became opt-in, so a
 * browser that remembered the old default doesn't flash it once. */
export const XMAS_SCENE_KEY = "docket-xmas-scene-v2";
/** "on" + "scene" flags as last saved by ChristmasMode, e.g. "10". */
function readCache() {
  try {
    const scene = localStorage.getItem(XMAS_SCENE_KEY) ?? "0";
    // Browsers from before "docket-xmas" was kept: the old background flag implies it.
    return (localStorage.getItem("docket-xmas") ?? localStorage.getItem("docket-xmas-scene") ?? "0") + scene;
  } catch {
    return "00";
  }
}

/** Days until a yyyy-mm-dd, counting from today (0 = today). */
export function daysUntil(day: string): number {
  return Math.round(DateTime.fromISO(day).diff(DateTime.now().startOf("day"), "days").days);
}
