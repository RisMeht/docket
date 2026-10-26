"use client";
import { useSyncExternalStore } from "react";

export const DISPLAY_KEY = "docket-display";
export type DisplayPreferences = {
  density: "comfortable" | "compact" | "spacious";
  panels: "glass" | "frosted";
  corners: "rounded" | "soft";
  background: number;
};
export const DEFAULT_DISPLAY: DisplayPreferences = {
  density: "comfortable", panels: "glass", corners: "rounded", background: 100,
};

export function parseDisplay(raw: string | null): DisplayPreferences {
  try {
    const value = JSON.parse(raw ?? "{}");
    return {
      density: ["comfortable", "compact", "spacious"].includes(value?.density) ? value.density : "comfortable",
      panels: value?.panels === "frosted" ? "frosted" : "glass",
      corners: value?.corners === "soft" ? "soft" : "rounded",
      background: typeof value?.background === "number" && Number.isFinite(value.background)
        ? Math.round(Math.max(30, Math.min(100, value.background))) : 100,
    };
  } catch {
    return { ...DEFAULT_DISPLAY };
  }
}

export function applyDisplay(preferences: DisplayPreferences) {
  const root = document.documentElement;
  root.dataset.density = preferences.density;
  root.dataset.panels = preferences.panels;
  root.dataset.corners = preferences.corners;
  root.style.setProperty("--scene-strength", String(preferences.background / 100));
}

// Stable snapshots avoid a render loop when several settings read the store.
let cached: DisplayPreferences | null = null;
const listeners = new Set<() => void>();
function read() {
  if (cached) return cached;
  try { cached = parseDisplay(localStorage.getItem(DISPLAY_KEY)); }
  catch { cached = { ...DEFAULT_DISPLAY }; }
  return cached;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const server = () => DEFAULT_DISPLAY;

export function useDisplayPreferences(): [DisplayPreferences, (patch: Partial<DisplayPreferences>) => void] {
  const preferences = useSyncExternalStore(subscribe, read, server);
  return [preferences, (patch) => {
    cached = parseDisplay(JSON.stringify({ ...read(), ...patch }));
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(cached)); } catch { /* Still apply for this visit. */ }
    applyDisplay(cached);
    listeners.forEach((listener) => listener());
  }];
}
