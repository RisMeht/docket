"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";

export interface MergedEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  description?: string | null;
  calendarLabel: string;
  provider: string;
  color?: string;
}

const KEY = "/api/ics-calendars/events";
const STORE = "docket-ics-events";

function stored(): { events: MergedEvent[] } | undefined {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as { events: MergedEvent[] }) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * External (ICS) calendar events. Reading those feeds is slow, so the last
 * result is kept in this browser and shown instantly — the fresh copy
 * swaps in quietly in the background. Warmed from the app layout, so it's
 * ready before Calendar is even opened.
 */
export function useIcsEvents(enabled: boolean) {
  return useSWR<{ events: MergedEvent[] }>(enabled ? KEY : null, fetcher, {
    fallbackData: typeof window === "undefined" ? undefined : stored(),
    revalidateOnMount: true,
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
    refreshInterval: 10 * 60_000,
    keepPreviousData: true,
    onSuccess: (data) => {
      try {
        localStorage.setItem(STORE, JSON.stringify(data));
      } catch {}
    },
  });
}
