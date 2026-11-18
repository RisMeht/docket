"use client";

/** Extra appearance preferences: a custom accent color and "still"
 * (paused) backgrounds. Stored per browser; applied before first paint by
 * THEME_INIT_SCRIPT, and live by these helpers. */

import { useSyncExternalStore } from "react";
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

/** The overall style: "original" (the full liquid glass) or "refined"
 * (matte glass, quieter color, less on screen). Kept in this browser. */
export const STYLE_KEY = "docket-style";
export type UiStyle = "original" | "refined";

export function getUiStyle(): UiStyle {
  try {
    return localStorage.getItem(STYLE_KEY) === "refined" ? "refined" : "original";
  } catch {
    return "original";
  }
}

export function setUiStyle(style: UiStyle) {
  try {
    if (style === "refined") localStorage.setItem(STYLE_KEY, "refined");
    else localStorage.removeItem(STYLE_KEY);
  } catch {}
  const root = document.documentElement;
  root.classList.add("theme-switching");
  if (style === "refined") root.setAttribute("data-style", "refined");
  else root.removeAttribute("data-style");
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  window.dispatchEvent(new CustomEvent("docket:ui-style", { detail: style }));
}

const styleSubscribe = (cb: () => void) => {
  window.addEventListener("docket:ui-style", cb);
  return () => window.removeEventListener("docket:ui-style", cb);
};
const styleSnapshot = (): UiStyle => (document.documentElement.getAttribute("data-style") === "refined" ? "refined" : "original");

/** The current style, live (for layouts that change shape in Refined, like
 * Today; pure styling uses the `refined:` CSS variant instead). */
export function useUiStyle(): UiStyle {
  return useSyncExternalStore(styleSubscribe, styleSnapshot, () => "original");
}
