"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";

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
  lastPath: string | null;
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
  tags: Record<string, string[]>;
  ai7: { requests: number; tokens: number };
  tablesReady: boolean;
}

export function useAnalytics() {
  return useSWR<Analytics>("/api/admin/analytics", fetcher, { refreshInterval: 60_000 });
}
export function useOverview() {
  return useSWR<Overview>("/api/admin/overview", fetcher, { refreshInterval: 60_000 });
}
