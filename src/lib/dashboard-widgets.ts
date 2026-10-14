"use client";

import { useSyncExternalStore } from "react";

export interface DashboardWidgetSettings {
  missingAlerts: boolean;
  starred: boolean;
  stats: boolean;
  /** The Rewards progress card. */
  progress: boolean;
}

const STORAGE_KEY = "docket-dashboard-widgets";
const DEFAULTS: DashboardWidgetSettings = { missingAlerts: true, starred: true, stats: true, progress: true };

let cached: DashboardWidgetSettings | null = null;
const listeners = new Set<() => void>();

function read(): DashboardWidgetSettings {
  if (typeof window === "undefined") return DEFAULTS;
  if (cached) return cached;
  let next: DashboardWidgetSettings = DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) next = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    next = DEFAULTS;
  }
  cached = next;
  return next;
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

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDashboardWidgets(): [DashboardWidgetSettings, (patch: Partial<DashboardWidgetSettings>) => void] {
  const settings = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  function update(patch: Partial<DashboardWidgetSettings>) {
    write({ ...read(), ...patch });
  }
  return [settings, update];
}
