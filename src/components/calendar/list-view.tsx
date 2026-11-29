"use client";

import type { DateTime } from "luxon";
import { ChevronRight } from "@/components/icons";
import type { TimelineItem } from "@/components/calendar/day-view";
import { AgendaList } from "@/components/calendar/calendar-data";
import { cn } from "@/lib/utils";

/**
 * The List view: two weeks as one scrolling list, a day at a time, with
 * what's due beside what's scheduled. Every title shows in full. Days with
 * nothing on them are skipped. Best on phones, where seven columns don't fit.
 */
export function ListView({
  start,
  length = 14,
  today,
  itemsOn,
  onSelect,
  onOpenDay,
}: {
  start: DateTime;
  length?: number;
  today: DateTime;
  itemsOn: (d: DateTime) => TimelineItem[];
  onSelect: (i: TimelineItem) => void;
  onOpenDay: (d: DateTime) => void;
}) {
  const days = Array.from({ length }, (_, i) => start.plus({ days: i }));
  const filled = days.map((d) => ({ d, items: itemsOn(d) })).filter((x) => x.items.length > 0);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
      {filled.length === 0 && (
        <p className="px-6 py-20 text-center text-[14px] text-foreground-muted">
          Nothing on from {start.toFormat("LLL d")} to {start.plus({ days: length - 1 }).toFormat("LLL d")}.
        </p>
      )}
      {filled.map(({ d, items }) => {
        const isToday = d.hasSame(today, "day");
        const dues = [...items.filter((i) => i.due && !i.due.done), ...items.filter((i) => i.due?.done)];
        const events = items.filter((i) => !i.due);
        const open = dues.filter((i) => !i.due!.done).length;
        return (
          <section key={d.toISODate()} data-plan-day={d.toISODate()} className="border-b border-border last:border-b-0">
            <button
              type="button"
              onClick={() => onOpenDay(d)}
              className="sticky top-0 z-10 flex w-full items-center gap-3 bg-[color-mix(in_srgb,var(--background)_78%,transparent)] px-4 py-2.5 text-left backdrop-blur-xl transition-colors hover:bg-[color-mix(in_srgb,var(--background)_70%,transparent)]"
            >
              <span className={cn("flex size-9 shrink-0 flex-col items-center justify-center rounded-[10px] leading-none", isToday ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground")}>
                <span className="text-[10px] font-semibold opacity-80">{d.toFormat("ccc")}</span>
                <span className="text-[15px] font-semibold tabular-nums">{d.day}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-foreground">{isToday ? "Today" : d.diff(today, "days").days === 1 ? "Tomorrow" : d.toFormat("cccc")}</span>
                <span className="block text-[12px] text-foreground-muted">
                  {[d.toFormat("LLLL d"), open && `${open} due`, events.length && `${events.length} event${events.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
            </button>
            <div className="grid gap-x-4 px-2 pb-3 pt-1 @min-[44rem]/calendar:grid-cols-2">
              {dues.length > 0 && (
                <div className="min-w-0">
                  <p className="px-2 pb-1 pt-1 text-[12px] font-semibold text-foreground-subtle">Due</p>
                  <AgendaList items={dues} />
                </div>
              )}
              {events.length > 0 && (
                <div className={cn("min-w-0", !dues.length && "@min-[44rem]/calendar:col-span-2")}>
                  <p className="px-2 pb-1 pt-1 text-[12px] font-semibold text-foreground-subtle">Schedule</p>
                  <AgendaList items={events} onOpenEvent={onSelect} />
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
