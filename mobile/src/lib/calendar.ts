import { useCallback, useEffect, useState } from "react";
import Storage from "expo-sqlite/kv-store";
import { api } from "./api";
import { useStore } from "./store";

/** One thing on the calendar that isn't homework or a task. */
export interface CalEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  color: string | null;
  source: string;
  url?: string | null;
  /** Docket's own events can be edited and deleted in the app. */
  editable?: boolean;
  notes?: string | null;
}

/*
 * Everything on the calendar besides assignments and tasks, from the same
 * sources the website's Calendar reads: Docket events, Canvas calendar
 * events, linked calendar feeds (.ics) and Google Calendar. Each source
 * fails on its own, so one broken feed never empties the calendar.
 */

const KEY = "docket.events.v1";
let lastLoad = 0;
let inflight: Promise<void> | null = null;
let current: CalEvent[] = read();
const listeners = new Set<(e: CalEvent[]) => void>();

function read(): CalEvent[] {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as CalEvent[]) : [];
  } catch {
    return [];
  }
}

type Docket = { id: string; title: string; startAt: string; endAt: string; allDay: boolean; location: string | null; color: string | null; notes?: string | null };
type CanvasEv = { id: string | number; title: string; startAt: string | null; endAt: string | null; allDay?: boolean; locationName?: string | null; htmlUrl?: string | null; course?: { color?: string | null; name?: string } | null };
type Feed = { id: string; title: string; start: string; end: string | null; allDay: boolean; location: string | null; calendarLabel: string; color?: string };
type Google = { id: string; title: string; start: string | null; end: string | null; allDay: boolean; location: string | null; calendar: string; color: string | null; htmlLink: string | null };

async function fetchAll(google: boolean) {
  const [docket, canvas, feeds, g] = await Promise.allSettled([
    api<{ events: Docket[] }>("/api/events"),
    api<{ events: CanvasEv[] }>("/api/canvas/events"),
    api<{ events: Feed[] }>("/api/ics-calendars/events"),
    google ? api<{ events: Google[] }>("/api/google-calendar/events") : Promise.resolve({ events: [] as Google[] }),
  ]);
  const out: CalEvent[] = [];
  if (docket.status === "fulfilled")
    for (const e of docket.value.events ?? []) out.push({ id: `d:${e.id}`, title: e.title, start: e.startAt, end: e.endAt, allDay: e.allDay, location: e.location, color: e.color ?? "#5856d6", source: "Docket", editable: true, notes: e.notes ?? null });
  if (canvas.status === "fulfilled")
    for (const e of canvas.value.events ?? []) if (e.startAt) out.push({ id: `c:${e.id}`, title: e.title, start: e.startAt, end: e.endAt, allDay: !!e.allDay, location: e.locationName ?? null, color: e.course?.color ?? "#e66000", source: e.course?.name ?? "Canvas", url: e.htmlUrl ?? null });
  if (feeds.status === "fulfilled")
    for (const e of feeds.value.events ?? []) out.push({ id: `f:${e.id}`, title: e.title, start: e.start, end: e.end, allDay: e.allDay, location: e.location, color: e.color ?? "#0ea5e9", source: e.calendarLabel });
  if (g.status === "fulfilled")
    for (const e of g.value.events ?? []) if (e.start) out.push({ id: `g:${e.id}`, title: e.title, start: e.start, end: e.end, allDay: e.allDay, location: e.location, color: e.color ?? "#4285f4", source: e.calendar || "Google", url: e.htmlLink });
  // Keep the last good copy if every source failed (offline).
  if ([docket, canvas, feeds, g].every((r) => r.status === "rejected")) return;
  out.sort((x, y) => x.start.localeCompare(y.start));
  current = out;
  lastLoad = Date.now();
  Storage.setItem(KEY, JSON.stringify(out)).catch(() => {});
  listeners.forEach((l) => l(out));
}

export function useEvents() {
  const google = !!useStore().google;
  const [events, setEvents] = useState<CalEvent[]>(current);
  const load = useCallback(
    async (force = false) => {
      if (!force && Date.now() - lastLoad < 10 * 60_000) return;
      if (!inflight) inflight = fetchAll(google).finally(() => (inflight = null));
      await inflight.catch(() => {});
    },
    [google],
  );

  useEffect(() => {
    listeners.add(setEvents);
    load().catch(() => {});
    return () => {
      listeners.delete(setEvents);
    };
  }, [load]);

  const [loading, setLoading] = useState(false);
  const reload = async () => {
    setLoading(true);
    await load(true);
    setLoading(false);
  };
  return { events, loading, reload, load: reload };
}

export const useCalendarEvents = useEvents;

/** Forces the next calendar read to refetch (after adding or editing an event). */
export function invalidateEvents() {
  lastLoad = 0;
}

/** The last loaded events (for the event sheet). */
export function currentEvents(): CalEvent[] {
  return current;
}
