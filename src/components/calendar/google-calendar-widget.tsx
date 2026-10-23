"use client";

import useSWR from "swr";
import { DateTime } from "luxon";
import { CalendarDays } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { useMe } from "@/lib/hooks";

interface GoogleEvent {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  location?: string | null;
  calendar?: string;
  color?: string | null;
}

export function GoogleCalendarWidget({ timezone, selectedDate }: { timezone: string; selectedDate: string | null }) {
  const { data: me } = useMe();
  const connected = Boolean(me?.googleCalendarConnection);
  const { data, error } = useSWR<{ events: GoogleEvent[] }>(connected ? "/api/google-calendar/events" : null, fetcher, {
    refreshInterval: 15 * 60_000,
  });

  const dayEvents = (data?.events ?? []).filter(
    (e) => {
      if (!selectedDate || !e.start) return false;
      // All-day events are plain dates (and may span several days).
      if (e.allDay) return e.start.slice(0, 10) <= selectedDate && selectedDate < (e.end ?? "9999-12-31").slice(0, 10);
      return DateTime.fromISO(e.start).setZone(timezone).toISODate() === selectedDate;
    }
  );

  if (!connected || error) return null;

  return (
    <div className="mt-5 glass-edge-t border-border/60 pt-4">
      <h3 className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground-muted">
        <CalendarDays className="size-3.5" /> Google Calendar
      </h3>
      {!data ? (
        <div className="h-16 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      ) : dayEvents.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-dashed border-border p-4 text-center text-[13px] text-foreground-subtle">
          Nothing on your calendar this day.
        </p>
      ) : (
        <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
          {dayEvents.slice(0, 12).map((e) => (
            <a
              key={e.id}
              href={e.htmlLink ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 transition-colors hover:bg-overlay-hover"
            >
              <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: e.color ?? "var(--accent)" }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground">{e.title}</p>
                <p className="truncate text-[11px] text-foreground-subtle">
                  {e.calendar ?? "Google Calendar"}
                  {e.location ? ` · ${e.location}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-foreground-subtle">
                {e.allDay || !e.start
                  ? "All day"
                  : DateTime.fromISO(e.start).setZone(timezone).toFormat("h:mm a")}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
