"use client";

import type { DateTime } from "luxon";
import { ChevronRight } from "@/components/icons";
import type { TimelineItem } from "@/components/calendar/day-view";
import { AgendaList } from "@/components/calendar/calendar-data";

/**
 * What's due in the days on screen, as one calm list beside the week:
 * the hours show your schedule, this shows your deadlines, so neither
 * crowds the other. Tick to finish, tap to open, drag onto a day to plan
 * when you'll do it.
 */
export function DuePanel({ days, today, itemsOn, onPickDay }: { days: DateTime[]; today: DateTime; itemsOn: (d: DateTime) => TimelineItem[]; onPickDay: (d: DateTime) => void }) {
  const groups = days
    .map((d) => {
      const due = itemsOn(d).filter((i) => i.due);
      return { d, items: [...due.filter((i) => !i.due!.done), ...due.filter((i) => i.due!.done)] };
    })
    .filter((g) => g.items.length > 0);
  const left = groups.reduce((n, g) => n + g.items.filter((i) => !i.due!.done).length, 0);
  const done = groups.reduce((n, g) => n + g.items.filter((i) => i.due!.done).length, 0);
  const thisWeek = days.some((d) => d.hasSame(today, "day"));
  const label = (d: DateTime) => {
    const diff = Math.round(d.startOf("day").diff(today.startOf("day"), "days").days);
    return diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday" : d.toFormat("cccc");
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-4 pb-2 pt-3.5">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{thisWeek ? "Due this week" : `Due ${days[0].toFormat("LLL d")} – ${days[days.length - 1].toFormat("LLL d")}`}</h3>
        <p className="text-[12px] text-foreground-muted">{left || done ? [left ? `${left} to do` : "All done", done ? `${done} done` : null].filter(Boolean).join(" · ") : "Nothing due"}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 [scrollbar-width:thin]">
        {groups.length === 0 && <p className="px-4 py-12 text-center text-[13px] text-foreground-subtle">A clear week. Nothing is due.</p>}
        {groups.map(({ d, items }) => (
          <section key={d.toISODate()} data-plan-day={d.toISODate()} className="mb-2 rounded-[14px]">
            <button
              type="button"
              onClick={() => onPickDay(d)}
              className="group flex w-full items-center gap-1.5 rounded-[10px] px-2 py-1 text-left transition-colors hover:bg-overlay-hover"
            >
              <span className={d.hasSame(today, "day") ? "text-[12px] font-semibold text-accent" : "text-[12px] font-semibold text-foreground-subtle"}>{label(d)}</span>
              <span className="text-[12px] text-foreground-subtle">{d.toFormat("LLL d")}</span>
              <ChevronRight className="ml-auto size-3.5 text-foreground-subtle opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
            <AgendaList items={items} compact draggable />
          </section>
        ))}
        {left > 0 && <p className="px-3 pt-1 text-[11px] leading-snug text-foreground-subtle">Drag one onto a day to plan when you&apos;ll work on it.</p>}
      </div>
    </div>
  );
}
