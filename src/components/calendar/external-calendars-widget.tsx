"use client";

import { DateTime } from "luxon";
import { CalendarDays } from "@/components/icons";
import { useIcsCalendars } from "@/lib/hooks";
import { useIcsEvents } from "@/lib/ics-events";


export function ExternalCalendarsWidget({ timezone, selectedDate }: { timezone: string; selectedDate: string | null }) {
  const { connections } = useIcsCalendars();
  const hasConnections = connections.length > 0;
  const { data, error } = useIcsEvents(hasConnections);

  const dayEvents = (data?.events ?? []).filter(
    (e) => selectedDate && DateTime.fromISO(e.start).setZone(timezone).toISODate() === selectedDate
  );

  if (!hasConnections || error) return null;

  return (
    <div className="mt-5 glass-edge-t border-border/60 pt-4">
      <h3 className="glass-control mb-2 inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] px-3.5 py-1.5 text-[13px] font-semibold text-foreground">
        <CalendarDays className="size-3.5 text-accent" /> Your calendars
      </h3>
      {!data ? (
        <p className="glass-control animate-pulse rounded-[var(--radius-lg)] px-4 py-3 text-[12.5px] text-foreground-muted">Loading your calendar…</p>
      ) : dayEvents.length === 0 ? (
        <p className="glass-control rounded-[var(--radius-lg)] p-4 text-center text-[12.5px] text-foreground-muted">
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
