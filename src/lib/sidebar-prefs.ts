"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SIDEBAR, parseSidebar, type SidebarPreferences } from "@/lib/sidebar-settings";
import { useBootValue } from "@/components/boot-provider";

export const SIDEBAR_KEY = "docket-sidebar";
let cached: SidebarPreferences | null = null;
const listeners = new Set<() => void>();
function read() {
  if (cached) return cached;
  try { cached = parseSidebar(localStorage.getItem(SIDEBAR_KEY)); }
  catch { cached = DEFAULT_SIDEBAR; }
  return cached;
}
function onStorage(event: StorageEvent) {
  if (event.key !== SIDEBAR_KEY && event.key !== null) return;
  cached = null;
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}
export function useSidebarPreferences(): [SidebarPreferences, (patch: Partial<SidebarPreferences>) => void] {
  // The server renders with the saved choice too (cookie, lib/boot.ts).
  const boot = useBootValue(SIDEBAR_KEY, parseSidebar);
  const settings = useSyncExternalStore(subscribe, read, () => boot);
  return [settings, patch => {
    cached = parseSidebar(JSON.stringify({ ...read(), ...patch }));
    try { localStorage.setItem(SIDEBAR_KEY, JSON.stringify(cached)); } catch { /* Apply for this visit if storage is unavailable. */ }
    listeners.forEach(listener => listener());
  }];
}
