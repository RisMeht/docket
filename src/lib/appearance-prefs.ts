"use client";

/** Extra appearance preferences: a custom accent color and "still"
 * (paused) backgrounds. Stored per browser; applied before first paint by
 * THEME_INIT_SCRIPT, and live by these helpers. */

import { saveLookSoon } from "@/lib/look-client";

export const ACCENT_KEY = "docket-accent";
export const STILL_KEY = "docket-still";

/** Apple-like system colours, deep enough to carry white text. */
export const ACCENT_SWATCHES = ["#0a6cdc", "#0e7586", "#2f8a3e", "#b3620b", "#c8441d", "#cf2f45", "#c0307c", "#6a4cc8", "#55595f"];

const VARS = ["--accent", "--accent-hover", "--accent-soft", "--accent-ring"];

export function applyAccent(hex: string | null) {
  const st = document.documentElement.style;
  if (!hex) {
    VARS.forEach((k) => st.removeProperty(k));
    return;
  }
  st.setProperty("--accent", hex);
  st.setProperty("--accent-hover", `color-mix(in srgb, ${hex} 85%, black)`);
  st.setProperty("--accent-soft", `color-mix(in srgb, ${hex} 14%, transparent)`);
  st.setProperty("--accent-ring", `color-mix(in srgb, ${hex} 35%, transparent)`);
}

export function getAccent(): string | null {
  try {
    return localStorage.getItem(ACCENT_KEY);
  } catch {
    return null;
  }
}

export function setAccent(hex: string | null) {
  try {
    if (hex) localStorage.setItem(ACCENT_KEY, hex);
    else localStorage.removeItem(ACCENT_KEY);
  } catch {}
  applyAccent(hex);
  saveLookSoon();
}

export function getStill(): boolean {
  try {
    return localStorage.getItem(STILL_KEY) === "1";
  } catch {
    return false;
  }
}

export function setStill(still: boolean) {
  try {
    if (still) localStorage.setItem(STILL_KEY, "1");
    else localStorage.removeItem(STILL_KEY);
  } catch {}
  document.documentElement.toggleAttribute("data-still", still);
  saveLookSoon();
}

