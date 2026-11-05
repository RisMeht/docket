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
  connectionId?: string;
}

type Feed = { events: MergedEvent[]; failed?: string[] };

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
// A calendar the server couldn't read this time keeps the events this
// browser last had for it, instead of vanishing until the next try.
async function fetchKeepingFailed(url: string): Promise<Feed> {
  const fresh = (await fetcher(url)) as Feed;
  if (!fresh.failed?.length) return fresh;
  const failed = new Set(fresh.failed);
  const kept = (stored()?.events ?? []).filter((e) => e.connectionId && failed.has(e.connectionId));
  return { ...fresh, events: [...fresh.events, ...kept].sort((a, b) => a.start.localeCompare(b.start)) };
}

export function useIcsEvents(enabled: boolean) {
  return useSWR<Feed>(enabled ? KEY : null, fetchKeepingFailed, {
    fallbackData: typeof window === "undefined" ? undefined : stored(),
    revalidateOnMount: true,
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
    refreshInterval: 20 * 60_000,
    keepPreviousData: true,
    onSuccess: (data) => {
      try {
        localStorage.setItem(STORE, JSON.stringify(data));
      } catch {}
    },
  });
}
