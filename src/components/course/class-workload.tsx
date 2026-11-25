"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { CalendarDays } from "@/components/icons";
import { useWorkItems } from "@/lib/use-work-items";
import { CRUNCH_MINUTES, workload } from "@/lib/planner";
import { formatMinutes } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

/**
 * One calm line on a class page: how much work this class has in the next
 * two weeks, and which day it lands hardest. Tap for the full planner.
 */
export function ClassWorkload({ courseId, color }: { courseId: string; color?: string | null }) {
  const { items, today } = useWorkItems();
  const mine = useMemo(() => items.filter((i) => i.courseId === courseId), [items, courseId]);
  const load = useMemo(() => workload(mine, today, 14), [mine, today]);
  const total = load.reduce((n, d) => n + d.minutes, 0);
  const count = load.reduce((n, d) => n + d.items.length, 0);
  if (!count) return null;
  const busiest = load.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  const max = Math.max(60, ...load.map((d) => d.minutes));
  const dayName = busiest.day === today ? "today" : DateTime.fromISO(busiest.day).toFormat("cccc");
  return (
    <button
      type="button"
      onClick={() => openUi("planner-workload")}
      className="glass hover-surface flex items-center gap-4 rounded-[var(--radius-lg)] px-4 py-3 text-left"
      aria-label={`About ${formatMinutes(total)} of work for this class in the next two weeks. Open the planner.`}
    >
      <CalendarDays className="size-5 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-foreground">About {formatMinutes(total)} in the next two weeks</span>
        <span className="block truncate text-[13px] text-foreground-muted">
          {count} {count === 1 ? "thing" : "things"} to do · busiest {dayName}
          {busiest.minutes > CRUNCH_MINUTES ? " (heavy)" : ""}
        </span>
      </span>
      <span aria-hidden className="flex h-8 shrink-0 items-end gap-[3px] max-[420px]:hidden">
        {load.map((d) => (
          <span key={d.day} className={cn("w-[5px] rounded-full", d.minutes ? "" : "bg-overlay-hover-strong")} style={{ height: `${d.minutes ? Math.max(18, (d.minutes / max) * 100) : 12}%`, background: d.minutes ? (color ?? "var(--accent)") : undefined, opacity: d.day === today ? 1 : 0.75 }} />
        ))}
      </span>
    </button>
  );
}
