"use client";

import { cn } from "@/lib/utils";

export type StripDay = { iso: string; weekday: string; day: string; count: number; today: boolean };

/**
 * The next seven days as one quiet row, the way Apple Calendar shows a
 * week: the weekday, the date, today in a filled circle, and a small dot
 * under any day with work due. Tap a day to jump to it in the list.
 * It sits inside the list's own glass card, so nothing floats on the scene.
 */
export function WeekStrip({ days, onPick }: { days: StripDay[]; onPick: (iso: string) => void }) {
  return (
    <div role="list" aria-label="Your next seven days" className="grid grid-cols-7">
      {days.map((d) => {
        const empty = d.count === 0;
        return (
          <button
            key={d.iso}
            role="listitem"
            type="button"
            disabled={empty}
            onClick={() => onPick(d.iso)}
            aria-label={`${d.today ? "Today" : d.weekday} ${d.day}: ${d.count ? `${d.count} due` : "nothing due"}`}
            className="group flex flex-col items-center gap-1 py-1.5 disabled:cursor-default"
          >
            <span className={cn("text-[11px] font-medium", d.today ? "text-accent" : "text-foreground-subtle")}>{d.weekday}</span>
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-full text-[15px] font-semibold tabular-nums transition-colors duration-150",
                d.today ? "bg-accent text-accent-foreground" : empty ? "text-foreground-subtle" : "text-foreground group-hover:bg-overlay-hover"
              )}
            >
              {d.day}
            </span>
            <span aria-hidden className={cn("size-1 rounded-full", empty ? "bg-transparent" : d.count >= 3 ? "bg-accent" : "bg-foreground-muted")} />
          </button>
        );
      })}
    </div>
  );
}
