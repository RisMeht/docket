"use client";
import { useSyncExternalStore } from "react";
import { DEFAULT_DISPLAY, parseDisplay, writeDisplay, type DisplayPreferences } from "@/lib/display-settings";
export { DEFAULT_DISPLAY, parseDisplay, type DisplayPreferences } from "@/lib/display-settings";
import { saveLookSoon } from "@/lib/look-client";
import { useBootValue } from "@/components/boot-provider";
export const DISPLAY_KEY = "docket-display";

export function applyDisplay(preferences: DisplayPreferences) {
  writeDisplay(document.documentElement, preferences);
}

// Shared, stable snapshots also synchronize open Docket tabs.
let cached: DisplayPreferences | null = null;
const listeners = new Set<() => void>();
function read() {
  if (cached) return cached;
  try { cached = parseDisplay(localStorage.getItem(DISPLAY_KEY)); }
  catch { cached = { ...DEFAULT_DISPLAY }; }
  return cached;
}
function onStorage(event: StorageEvent) {
  if (event.key !== DISPLAY_KEY && event.key !== null) return;
  cached = null;
  applyDisplay(read());
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}
export function useDisplayPreferences(): [DisplayPreferences, (patch: Partial<DisplayPreferences>) => void] {
  const boot = useBootValue(DISPLAY_KEY, parseDisplay);
  const preferences = useSyncExternalStore(subscribe, read, () => boot);
  return [preferences, (patch) => {
    cached = parseDisplay(JSON.stringify({ ...read(), ...patch }));
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(cached)); } catch { /* Still apply for this visit. */ }
    applyDisplay(cached);
    listeners.forEach((listener) => listener());
    saveLookSoon();
  }];
}
