"use client";

import { motion } from "framer-motion";
import type { DateTime } from "luxon";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The week around the open day, as one quiet row on top of the Day view
 * (it used to sit on Today): the weekday, the date, today in accent, the
 * open day in a filled circle that glides as you move, and a small dot
 * under any day with something on it. Tap a day to open it.
 */
export function DayStrip({
  days,
  selected,
  today,
  dueOn,
  hasItems,
  onPick,
}: {
  days: DateTime[];
  selected: DateTime;
  today: DateTime;
  /** How much is due that day (3 or more gets an accent dot). */
  dueOn: (d: DateTime) => number;
  hasItems: (d: DateTime) => boolean;
  onPick: (d: DateTime) => void;
}) {
  return (
    <div role="tablist" aria-label="Days this week" className="grid shrink-0 grid-cols-7 border-b border-border px-1.5 py-1.5">
      {days.map((d) => {
        const isSel = d.hasSame(selected, "day");
        const isToday = d.hasSame(today, "day");
        const due = dueOn(d);
        const any = hasItems(d);
        return (
          <button
            key={d.toISODate()}
            type="button"
            role="tab"
            aria-selected={isSel}
            data-plan-day={d.toISODate()}
            onClick={() => onPick(d)}
            aria-label={`${isToday ? "Today, " : ""}${d.toFormat("cccc, LLLL d")}${due ? `, ${due} due` : ""}`}
            className="group flex flex-col items-center gap-1 rounded-[var(--r-md)] py-1 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
          >
            <span className={cn("text-[12px] font-medium", isToday ? "text-accent" : "text-foreground-subtle")}>{d.toFormat("ccc")}</span>
            <span
              className={cn(
                "t-num relative flex size-9 items-center justify-center rounded-full text-[16px] font-semibold transition-colors duration-150",
                isSel ? "text-accent-foreground" : isToday ? "text-accent group-hover:bg-accent-soft" : "text-foreground group-hover:bg-overlay-hover"
              )}
            >
              {isSel && <motion.span layoutId="day-strip-sel" aria-hidden className="absolute inset-0 rounded-full bg-accent" transition={SPRING.default} />}
              <span className="relative">{d.day}</span>
            </span>
            <span aria-hidden className={cn("size-1 rounded-full", !any ? "bg-transparent" : due >= 3 ? "bg-accent" : "bg-foreground-subtle")} />
          </button>
        );
      })}
    </div>
  );
}
