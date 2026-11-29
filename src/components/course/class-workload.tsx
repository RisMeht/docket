"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { useWorkItems } from "@/lib/use-work-items";
import { CRUNCH_MINUTES, workload } from "@/lib/planner";
import { cn } from "@/lib/utils";

/** How much work a class has over the next two weeks, day by day. */
export function useClassWorkload(courseId: string) {
  const { items, today } = useWorkItems();
  const mine = useMemo(() => items.filter((i) => i.courseId === courseId), [items, courseId]);
  const load = useMemo(() => workload(mine, today, 14), [mine, today]);
  const total = load.reduce((n, d) => n + d.minutes, 0);
  const count = load.reduce((n, d) => n + d.items.length, 0);
  const busiest = count ? load.reduce((a, b) => (b.minutes > a.minutes ? b : a)) : null;
  const busiestName = busiest ? (busiest.day === today ? "today" : DateTime.fromISO(busiest.day).toFormat("cccc")) : null;
  return { load, today, total, count, busiestName, heavy: !!busiest && busiest.minutes > CRUNCH_MINUTES };
}

/** Fourteen little bars, one per day, in the class's color. */
export function WorkloadBars({ load, today, color, className }: { load: { day: string; minutes: number }[]; today: string; color?: string | null; className?: string }) {
  const max = Math.max(60, ...load.map((d) => d.minutes));
  return (
    <span aria-hidden className={cn("flex h-7 items-end gap-[3px]", className)}>
      {load.map((d, i) => (
        <span
          key={d.day}
          className={cn("workload-bar w-[4px] rounded-full", !d.minutes && "bg-overlay-hover-strong")}
          style={{
            height: `${d.minutes ? Math.max(22, (d.minutes / max) * 100) : 14}%`,
            background: d.minutes ? (color ?? "var(--accent)") : undefined,
            opacity: d.day === today ? 1 : 0.7,
            animationDelay: `${i * 18}ms`,
          }}
        />
      ))}
    </span>
  );
}
