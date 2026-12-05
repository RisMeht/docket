import { useCallback, useEffect, useState } from "react";
import Storage from "expo-sqlite/kv-store";
import { api } from "./api";

/** One thing on the calendar that isn't homework: a Canvas event (test day,
 * field trip) or an event from the student's Google Calendar. */
export interface CalEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  color: string | null;
  source: string;
  url: string | null;
}

type CanvasEvent = { id: string; title: string; startAt: string; endAt: string | null; allDay: boolean; location: string | null; htmlUrl: string | null; course: { name: string; color: string } | null };
type GoogleEvent = { id: string; title: string; start: string; end: string | null; allDay: boolean; location: string | null; htmlLink: string | null; calendar?: string; color?: string | null };

const KEY = "docket.calendar.v1";

function read(): CalEvent[] {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? "[]") as CalEvent[];
  } catch {
    return [];
  }
}

/** Loads when the Calendar tab first opens and on pull; Google is a live
 * call, so it is never polled. */
export function useCalendarEvents() {
  const [events, setEvents] = useState<CalEvent[]>(read);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (spin = true) => {
    if (spin) setLoading(true);
    const [canvas, google] = await Promise.allSettled([
      api<{ events: CanvasEvent[] }>("/api/canvas/events"),
      api<{ events: GoogleEvent[] }>("/api/google-calendar/events"),
    ]);
    const out: CalEvent[] = [];
    if (canvas.status === "fulfilled")
      for (const e of canvas.value.events)
        out.push({ id: `c${e.id}`, title: e.title, start: e.startAt, end: e.endAt, allDay: e.allDay, location: e.location, color: e.course?.color ?? null, source: e.course?.name ?? "Canvas", url: e.htmlUrl });
    if (google.status === "fulfilled")
      for (const e of google.value.events)
        out.push({ id: `g${e.id}`, title: e.title, start: e.start, end: e.end, allDay: e.allDay, location: e.location, color: e.color ?? null, source: e.calendar ?? "Google Calendar", url: e.htmlLink });
    // Keep what we had when both calls fail (offline).
    if (canvas.status === "fulfilled" || google.status === "fulfilled") {
      out.sort((a, b) => a.start.localeCompare(b.start));
      setEvents(out);
      Storage.setItem(KEY, JSON.stringify(out)).catch(() => {});
    }
    setLoading(false);
  }, []);

  // After the first frame, so opening the tab never waits on the network.
  useEffect(() => {
    const id = setTimeout(() => load(false), 0);
    return () => clearTimeout(id);
  }, [load]);

  return { events, loading, load };
}
