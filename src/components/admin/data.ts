"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { DEFAULT_PREFS, normalizePrefs, type AdminPrefs } from "@/lib/admin-prefs";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isActive: boolean;
  lastLoginAt: string | null;
  lastLoginMethod: string | null;
  loginCount: number;
  lastSeen: string | null;
  lastSync: string | null;
  online: "active" | "idle" | null;
  openTabs: number;
  minutes7: number;
  totalMinutes: number;
  totalOpens: number;
  opens7: number;
  activeDays30: number;
  streak: number;
  canvas: string | null;
  canvasBroken: boolean;
  assignments: number;
  completed: number;
  tasks: number;
  notes: number;
  activeToday: boolean;
}

export interface Analytics {
  live: { people: number; idlePeople: number; tabs: number; activeTabs: number; list: { tabId: string; name: string; email: string; path: string; idle: boolean; device: string | null; since: string; lastSeenAt: string }[] };
  kpis: {
    minutes7: number;
    avgMinutesPerActiveUser7: number;
    totalUsers: number;
    newUsers7: number;
    newUsers30: number;
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
    canvasConnectedPct: number;
    extensionUsers: number;
    opens7: number;
    avgOpensPerActiveUser7: number;
    d1: number | null;
    d7: number | null;
    d30: number | null;
    neverReturned: number;
  };
  daily: { day: string; activeUsers: number; opens: number; minutes: number; signups: number }[];
  users: AdminUserRow[];
}

export interface Overview {
  attention: { syncErrors: { userId: string; name: string; error: string | null; at: string | null }[]; expiring: { userId: string; name: string; at: string }[]; openBugs: number; unreadReplies: number };
  topPages: { path: string; n: number }[];
  ai7: { requests: number; tokens: number };
  tablesReady: boolean;
}

export function useAnalytics(enabled = true) {
  return useSWR<Analytics>(enabled ? "/api/admin/analytics" : null, fetcher, { refreshInterval: 120_000 });
}
export function useOverview() {
  return useSWR<Overview>("/api/admin/overview", fetcher, { refreshInterval: 120_000 });
}

export interface Pulse { live: number; openFeedback: number; unreadReplies: number; scheduled: number; reports?: number }
/** Badges and the online dot in the admin chrome. Cheap counts only. */
export function usePulse() {
  return useSWR<Pulse>("/api/admin/pulse", fetcher, { refreshInterval: 120_000 });
}

/** The admin's saved layout. `save` updates the screen first, then the server. */
export function usePrefs() {
  const swr = useSWR<{ prefs: AdminPrefs }>("/api/admin/prefs", fetcher, { revalidateOnFocus: false });
  const prefs = swr.data ? normalizePrefs(swr.data.prefs) : DEFAULT_PREFS;
  const save = async (next: AdminPrefs) => {
    await swr.mutate(
      async () => {
        const res = await fetch("/api/admin/prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
        if (!res.ok) throw new Error("save failed");
        return (await res.json()) as { prefs: AdminPrefs };
      },
      { optimisticData: { prefs: next }, rollbackOnError: true, revalidate: false }
    ).catch(() => {});
  };
  return { prefs, save, loaded: !!swr.data };
}
