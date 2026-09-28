"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { priorityRank } from "@/components/priority-flag";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { GoogleCalendarWidget } from "@/components/calendar/google-calendar-widget";
import { ExternalCalendarsWidget } from "@/components/calendar/external-calendars-widget";
import { useAssignmentActions } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function CalendarPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const tz = timezone ?? "America/New_York";
  const [cursor, setCursor] = useState(() => DateTime.now().setZone(tz).startOf("month"));
  const [selected, setSelected] = useState<string | null>(DateTime.now().setZone(tz).toISODate());

  const byDay = useMemo(() => {
    const map = new Map<string, typeof assignments>();
    for (const a of assignments) {
      if (!a.dueAt) continue;
      const key = DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz).toISODate();
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }
    return map;
  }, [assignments, tz]);

  const monthStart = cursor.startOf("month");
  const gridStart = monthStart.startOf("week");
  const days = Array.from({ length: 42 }, (_, i) => gridStart.plus({ days: i }));
  const today = DateTime.now().setZone(tz).toISODate();
  const selectedItems = useMemo(() => {
    const items = selected ? (byDay.get(selected) ?? []) : [];
    return [...items].sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
  }, [selected, byDay]);

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="h-96 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col gap-6 p-4 md:p-6 lg:flex-row"
    >
      <div className="flex-1">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[17px] font-semibold tracking-tight">{cursor.toFormat("MMMM yyyy")}</h2>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => setCursor(cursor.minus({ months: 1 }))}>
              <ChevronLeft />
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setCursor(DateTime.now().setZone(tz).startOf("month"))}>
              Today
            </Button>
            <Button size="icon" variant="ghost" onClick={() => setCursor(cursor.plus({ months: 1 }))}>
              <ChevronRight />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-foreground-subtle">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="pb-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const key = d.toISODate()!;
              const items = byDay.get(key) ?? [];
              const inMonth = d.month === cursor.month;
              const isToday = key === today;
              const isSelected = key === selected;
              const missingCount = items.filter((a) => a.status === "missing").length;

              return (
                <motion.button
                  key={key}
                  onClick={() => setSelected(key)}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className={cn(
                    "flex aspect-square flex-col items-center justify-start gap-1 rounded-[var(--radius-md)] p-1.5 text-left transition-colors",
                    isSelected
                      ? "border border-accent bg-accent-soft"
                      : inMonth
                        ? "glass relative hover:border-border-strong"
                        : "border border-transparent opacity-40"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-[11px] transition-colors",
                      isToday && "bg-accent text-white font-semibold"
                    )}
                  >
                    {d.day}
                  </span>
                  <div className="flex flex-wrap justify-center gap-0.5">
                    {items.slice(0, 4).map((a, i) => (
                      <span
                        key={i}
                        className="size-1.5 rounded-full"
                        style={{ background: a.status === "missing" ? "var(--danger)" : a.course.color }}
                      />
                    ))}
                  </div>
                  {missingCount > 0 && <span className="text-[9px] font-medium text-danger">{missingCount}</span>}
                </motion.button>
              );
            })}
        </div>
      </div>

      <div className="w-full shrink-0 lg:w-80">
        <h3 className="glass-control mb-2 inline-flex rounded-full px-4 py-1.5 text-[13.5px] font-semibold text-foreground">
          {selected ? DateTime.fromISO(selected).toFormat("EEEE, MMMM d") : "Select a day"}
        </h3>
        {selectedItems.length === 0 ? (
          <p className="glass rounded-[var(--radius-lg)] p-6 text-center text-sm text-foreground-muted">
            Nothing due this day.
          </p>
        ) : (
          <StaggerGroup key={selected} className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
            {selectedItems.map((a) => (
              <StaggerItem key={a.id}>
                <AssignmentRow
                  assignment={a}
                  timezone={tz}
                  compact
                  onToggleComplete={toggleComplete}
                  onToggleStar={toggleStar}
                  onUpdated={(id, patch) => update(id, patch)}
                />
              </StaggerItem>
            ))}
          </StaggerGroup>
        )}
        <GoogleCalendarWidget timezone={tz} selectedDate={selected} />
        <ExternalCalendarsWidget timezone={tz} selectedDate={selected} />
      </div>
    </motion.div>
  );
}
