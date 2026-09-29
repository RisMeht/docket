"use client";

import useSWR from "swr";
import { DateTime } from "luxon";
import { CalendarDays } from "lucide-react";
import { fetcher } from "@/lib/types";
import { useIcsCalendars } from "@/lib/hooks";

interface MergedEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  calendarLabel: string;
  provider: string;
}

export function ExternalCalendarsWidget({ timezone, selectedDate }: { timezone: string; selectedDate: string | null }) {
  const { connections } = useIcsCalendars();
  const hasConnections = connections.length > 0;
  const { data, error } = useSWR<{ events: MergedEvent[] }>(hasConnections ? "/api/ics-calendars/events" : null, fetcher, {
    refreshInterval: 5 * 60_000,
  });

  const dayEvents = (data?.events ?? []).filter(
    (e) => selectedDate && DateTime.fromISO(e.start).setZone(timezone).toISODate() === selectedDate
  );

  if (!hasConnections || error) return null;

  return (
    <div className="mt-5 glass-edge-t border-border/60 pt-4">
      <h3 className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground-muted">
        <CalendarDays className="size-3.5" /> External Calendars
      </h3>
      {!data ? (
        <p className="animate-pulse px-1 text-[12.5px] text-foreground-subtle">Loading your calendar…</p>
      ) : dayEvents.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-dashed border-border p-4 text-center text-[12.5px] text-foreground-subtle">
          Nothing on your calendars this day.
        </p>
      ) : (
        <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
          {dayEvents.slice(0, 8).map((e) => (
            <div key={e.id} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2">
              <span className="size-1.5 shrink-0 rounded-full bg-accent" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground">{e.title}</p>
                <p className="truncate text-[11px] text-foreground-subtle">
                  {e.calendarLabel}
                  {e.location ? ` · ${e.location}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-foreground-subtle">
                {e.allDay ? "All day" : DateTime.fromISO(e.start).setZone(timezone).toFormat("EEE h:mm a")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
