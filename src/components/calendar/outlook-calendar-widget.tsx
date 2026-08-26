"use client";

import useSWR from "swr";
import { DateTime } from "luxon";
import { CalendarDays } from "lucide-react";
import { fetcher } from "@/lib/types";
import { useMe } from "@/lib/hooks";

interface IcsEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
}

export function OutlookCalendarWidget({ timezone }: { timezone: string }) {
  const { data: me } = useMe();
  const connected = Boolean(me?.outlookCalendarConnection);
  const { data, error } = useSWR<{ events: IcsEvent[] }>(connected ? "/api/outlook-calendar/events" : null, fetcher, {
    refreshInterval: 5 * 60_000,
  });

  if (!connected || error) return null;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground-muted">
        <CalendarDays className="size-3.5" /> Outlook Calendar
      </h3>
      {!data ? (
        <div className="h-16 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      ) : data.events.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-dashed border-border p-4 text-center text-[12.5px] text-foreground-subtle">
          Nothing on your calendar this week.
        </p>
      ) : (
        <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
          {data.events.slice(0, 8).map((e) => (
            <div key={e.id} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2">
              <span className="size-1.5 shrink-0 rounded-full bg-accent" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground">{e.title}</p>
                {e.location && <p className="truncate text-[11px] text-foreground-subtle">{e.location}</p>}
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
