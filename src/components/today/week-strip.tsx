"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { Check } from "@/components/icons";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * This week at a glance: one column a day, a dot for each thing due (filled
 * once it's done), today ringed. Tapping a day jumps to it in the list.
 */
export function WeekStrip({ assignments, tasks, timezone, onPick }: { assignments: AssignmentDTO[]; tasks: TaskDTO[]; timezone: string; onPick: (isoDate: string) => void }) {
  const now = DateTime.now().setZone(timezone);
  const todayIso = now.toISODate();
  const days = useMemo(() => {
    const now = DateTime.fromISO(todayIso!, { zone: timezone });
    const start = now.startOf("week");
    return Array.from({ length: 7 }, (_, i) => {
      const d = start.plus({ days: i });
      const due: boolean[] = [];
      for (const a of assignments) {
        if (!a.dueAt || a.hidden || a.status === "excused") continue;
        if (DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(timezone).hasSame(d, "day")) due.push(a.status === "completed");
      }
      for (const t of tasks) {
        if (t.dueAt && DateTime.fromISO(t.dueAt).setZone(timezone).hasSame(d, "day")) due.push(t.completed);
      }
      return { iso: d.toISODate()!, letter: d.toFormat("ccc"), num: d.day, today: d.hasSame(now, "day"), past: d < now.startOf("day"), due };
    });
  }, [assignments, tasks, timezone, todayIso]);

  return (
    <div className="grid grid-cols-7 gap-1">
      {days.map((d) => {
        const open = d.due.filter((x) => !x).length;
        const allDone = d.due.length > 0 && open === 0;
        return (
          <button
            key={d.iso}
            type="button"
            onClick={() => onPick(d.iso)}
            disabled={!d.due.length}
            aria-label={`${d.letter} ${d.num}: ${d.due.length ? `${open} to do of ${d.due.length}` : "nothing due"}`}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-[14px] py-2 transition-colors",
              d.due.length && "hover:bg-overlay-hover",
              d.today && "bg-accent-soft hover:bg-accent-soft"
            )}
          >
            <span className={cn("text-[12px] font-medium", d.today ? "text-accent" : "text-foreground-subtle")}>{d.letter}</span>
            <span className={cn("text-[16px] font-semibold tabular-nums leading-none", d.today ? "text-accent" : d.past ? "text-foreground-subtle" : "text-foreground")}>{d.num}</span>
            <span className="flex h-3 items-center gap-[3px]">
              {allDone ? (
                <Check className="size-3 text-success" weight="bold" />
              ) : (
                <>
                  {d.due.slice(0, 4).map((done, i) => (
                    <span key={i} className={cn("size-[5px] rounded-full", done ? "bg-foreground-subtle/50" : d.past ? "bg-danger" : "bg-foreground")} />
                  ))}
                  {d.due.length > 4 && <span className="text-[10px] font-semibold leading-none text-foreground-subtle">+</span>}
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
