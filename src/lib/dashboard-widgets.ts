"use client";

import { useSyncExternalStore } from "react";
import { useBootValue } from "@/components/boot-provider";

export interface DashboardWidgetSettings {
  missingAlerts: boolean;
  starred: boolean;
  stats: boolean;
  /** The Rewards progress card. */
  progress: boolean;
  /** Your companion card (Rewards). */
  companion: boolean;
}

const STORAGE_KEY = "docket-dashboard-widgets";
const DEFAULTS: DashboardWidgetSettings = { missingAlerts: true, starred: true, stats: true, progress: true, companion: true };

let cached: DashboardWidgetSettings | null = null;
const listeners = new Set<() => void>();

function parse(raw: string | null): DashboardWidgetSettings {
  try {
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

function read(): DashboardWidgetSettings {
  if (typeof window === "undefined") return DEFAULTS;
  if (cached) return cached;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {}
  cached = parse(raw);
  return cached;
}

function write(next: DashboardWidgetSettings) {
  cached = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // best-effort — localStorage can be unavailable in private browsing
  }
  listeners.forEach((l) => l());
}

// Changed in another tab (Settings open beside Today): pick it up there too.
function onStorage(e: StorageEvent) {
  if (e.key !== STORAGE_KEY) return;
  cached = null;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function useDashboardWidgets(): [DashboardWidgetSettings, (patch: Partial<DashboardWidgetSettings>) => void] {
  const boot = useBootValue(STORAGE_KEY, parse);
  const settings = useSyncExternalStore(subscribe, read, () => boot);
  function update(patch: Partial<DashboardWidgetSettings>) {
    write({ ...read(), ...patch });
  }
  return [settings, update];
}
