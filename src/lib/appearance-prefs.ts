"use client";

/** Extra appearance preferences: a custom accent color and "still"
 * (paused) backgrounds. Stored per browser; applied before first paint by
 * THEME_INIT_SCRIPT, and live by these helpers. */

import { saveLookSoon } from "@/lib/look-client";

export const ACCENT_KEY = "docket-accent";
export const STILL_KEY = "docket-still";

export const ACCENT_SWATCHES = ["#2383e2", "#0ea5b7", "#16a34a", "#f59e0b", "#f97316", "#ef4444", "#ec4899", "#8b5cf6"];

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

