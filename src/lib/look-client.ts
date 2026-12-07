"use client";

import { LOOK_STORAGE } from "@/lib/look-storage";
import type { SavedLook } from "@/lib/saved-look";

/** This browser's look, as saved in its storage. */
export function readLocalLook(): SavedLook {
  const look: SavedLook = {};
  try {
    const theme = localStorage.getItem(LOOK_STORAGE.theme);
    if (theme === "light" || theme === "dark") look.theme = theme;
    if (localStorage.getItem(LOOK_STORAGE.appearance) === "auto") look.auto = true;
    const scene = localStorage.getItem(LOOK_STORAGE.scene);
    if (scene && scene !== "custom" && /^[a-z-]{1,24}$/.test(scene)) look.scene = scene;
    const accent = localStorage.getItem(LOOK_STORAGE.accent);
    look.accent = accent && /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : null;
    look.still = localStorage.getItem(LOOK_STORAGE.still) === "1";
    const display = localStorage.getItem(LOOK_STORAGE.display);
    if (display && display.length <= 2000) look.display = display;
    // The Calendar view lives in the calendar's own settings (calendar-prefs.ts).
    const cal = JSON.parse(localStorage.getItem(LOOK_STORAGE.calendar) ?? "null") as { view?: unknown } | null;
    if (cal && (cal.view === "day" || cal.view === "week" || cal.view === "month" || cal.view === "list")) look.calView = cal.view;
  } catch {}
  return look;
}

/** True when this browser has no look saved (new, or wiped). */
export function hasLocalLook(): boolean {
  try {
    return localStorage.getItem(LOOK_STORAGE.theme) !== null || localStorage.getItem(LOOK_STORAGE.scene) !== null;
  } catch {
    return true;
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Saves this browser's look to the account a moment after it changes
 * (several quick changes become one save). */
export function saveLookSoon() {
  if (typeof window === "undefined") return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void fetch("/api/user/look", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(readLocalLook()), keepalive: true }).catch(() => {});
  }, 1500);
}
