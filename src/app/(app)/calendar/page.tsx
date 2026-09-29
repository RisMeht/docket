"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, MapPin, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList } from "@/components/motion/presence";
import { GoogleCalendarWidget } from "@/components/calendar/google-calendar-widget";
import { ExternalCalendarsWidget } from "@/components/calendar/external-calendars-widget";
import { useAssignmentActions, useCanvasEvents, type CanvasEventDTO } from "@/lib/hooks";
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

  const { events } = useCanvasEvents();
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CanvasEventDTO[]>();
    for (const e of events) {
      if (!e.startAt) continue;
      // All-day events are stored at midnight UTC; read them as that date.
      const key = e.allDay ? e.startAt.slice(0, 10) : DateTime.fromISO(e.startAt, { zone: "utc" }).setZone(tz).toISODate();
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return map;
  }, [events, tz]);
  const selectedEvents = selected ? (eventsByDay.get(selected) ?? []) : [];

  const monthStart = cursor.startOf("month");
  // Weeks start on Sunday to match the S M T W T F S header (Luxon's
  // startOf("week") is Monday), and only the weeks this month touches.
  const gridStart = monthStart.minus({ days: monthStart.weekday % 7 });
  const monthEnd = monthStart.endOf("month").startOf("day");
  const weeks = Math.ceil((monthEnd.diff(gridStart, "days").days + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => gridStart.plus({ days: i }));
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
    <div className="flex flex-col gap-5 p-4 md:p-6 lg:h-[calc(100dvh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* One glass panel for the whole month. Each day used to be its own
          frosted panel — ~35 live blurs of the moving scene at once, which
          is what made opening Calendar (and the sidebar pill) stutter. */}
      <div className="glass relative flex min-h-0 flex-1 flex-col rounded-[var(--radius-xl)] p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold tracking-tight">{cursor.toFormat("MMMM yyyy")}</h2>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => setCursor(cursor.minus({ months: 1 }))}>
              <ChevronLeft />
            </Button>
            <Button size="sm" variant="secondary" onClick={() => {
                const now = DateTime.now().setZone(tz);
                setCursor(now.startOf("month"));
                setSelected(now.toISODate());
              }}>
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
        <div className="grid min-h-0 grid-cols-7 gap-1 sm:gap-1.5 lg:flex-1 lg:[grid-template-rows:repeat(var(--weeks),minmax(0,1fr))]" style={{ ["--weeks" as string]: weeks }}>
            {days.map((d) => {
              const key = d.toISODate()!;
              const items = byDay.get(key) ?? [];
              const dayEvents = eventsByDay.get(key) ?? [];
              const inMonth = d.month === cursor.month;
              const isToday = key === today;
              const isSelected = key === selected;
              const isDone = (a: (typeof items)[number]) => a.status === "completed" || a.status === "excused";
              const isLate = (a: (typeof items)[number]) => a.status === "missing" || a.status === "overdue";
              // To-do first, then late, then done — the chips that need you lead.
              const sorted = [...items].sort((x, y) => Number(isDone(x)) - Number(isDone(y)) || Number(isLate(y)) - Number(isLate(x)));
              const doneCount = items.filter(isDone).length;
              const allDone = items.length > 0 && doneCount === items.length;

              return (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  className={cn(
                    "group relative flex min-h-[4.25rem] flex-col gap-1 overflow-hidden rounded-[var(--radius-md)] border p-1.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.97] sm:min-h-[6.5rem] sm:p-2 lg:min-h-0",
                    isSelected
                      ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent),0_8px_24px_-12px_var(--accent)]"
                      : inMonth
                        ? "cal-cell border-border/50 hover:border-border-strong"
                        : "border-transparent bg-transparent opacity-45 hover:opacity-70"
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums transition-colors sm:size-7 sm:text-[13px]",
                        isToday ? "bg-accent text-accent-foreground shadow-[0_4px_12px_-4px_var(--accent)]" : "text-foreground"
                      )}
                    >
                      {d.day}
                    </span>
                    {allDone && <CheckCircle2 className="hidden size-3.5 text-success sm:block" />}
                  </span>

                  {/* Laptop: labelled chips. */}
                  <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    {sorted.slice(0, 3).map((a, ci) => {
                      const done = isDone(a);
                      const late = isLate(a);
                      return (
                        <span
                          key={a.id}
                          className={cn(
                            "cal-chip flex min-w-0 items-center gap-1 rounded-[7px] px-1.5 py-[3px] text-[11px] font-medium leading-tight",
                            ci === 2 && "[@media(max-height:860px)]:hidden",
                            done ? "text-foreground-subtle line-through decoration-foreground-subtle/60" : late ? "text-danger" : "text-foreground"
                          )}
                          style={{
                            background: done
                              ? "var(--overlay-hover)"
                              : late
                                ? "color-mix(in srgb, var(--danger) 14%, transparent)"
                                : `color-mix(in srgb, ${a.course.color} 18%, transparent)`,
                          }}
                        >
                          {done ? (
                            <CheckCircle2 className="size-3 shrink-0 text-success" />
                          ) : (
                            <span className="h-2.5 w-[3px] shrink-0 rounded-full" style={{ background: late ? "var(--danger)" : a.course.color }} />
                          )}
                          <span className="truncate">{a.name}</span>
                        </span>
                      );
                    })}
                    {sorted.length + dayEvents.length > 3 && (
                      <span className="px-1.5 text-[10.5px] font-semibold text-foreground-subtle">+{sorted.length + dayEvents.length - Math.min(3, sorted.length)} more</span>
                    )}
                    {sorted.length < 3 &&
                      dayEvents.slice(0, 3 - sorted.length).map((e) => (
                        <span key={e.id} className="flex min-w-0 items-center gap-1 rounded-[6px] border border-dashed px-1.5 py-[2px] text-[11px] font-medium text-foreground-muted" style={{ borderColor: e.course?.color ?? "var(--accent)" }}>
                          <span className="truncate">{e.title}</span>
                        </span>
                      ))}
                  </span>

                  {/* Phone: bigger dots — solid to-do, hollow done, red late. */}
                  <span className="flex flex-wrap gap-1 sm:hidden">
                    {sorted.slice(0, 4).map((a) => {
                      const done = isDone(a);
                      return (
                        <span
                          key={a.id}
                          className="size-2 rounded-full"
                          style={
                            done
                              ? { boxShadow: "inset 0 0 0 1.5px var(--success)" }
                              : { background: isLate(a) ? "var(--danger)" : a.course.color }
                          }
                        />
                      );
                    })}
                  </span>
                </button>
              );
            })}
        </div>
      </div>

      <div className="w-full shrink-0 lg:flex lg:min-h-0 lg:w-[18rem] xl:w-[22rem] lg:flex-col lg:overflow-y-auto lg:overscroll-contain lg:pb-4">
        <h3 className="glass-control mb-2 inline-flex rounded-full px-4 py-1.5 text-[13.5px] font-semibold text-foreground">
          {selected ? DateTime.fromISO(selected).toFormat("EEEE, MMMM d") : "Select a day"}
        </h3>
        {selectedEvents.length > 0 && (
          <div className="glass relative mb-3 flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
            {selectedEvents.map((e) => (
              <a
                key={e.id}
                href={e.htmlUrl ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover"
              >
                <span className="mt-1.5 size-2 shrink-0 rounded-full border-2" style={{ borderColor: e.course?.color ?? "var(--accent)" }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-foreground">{e.title}</span>
                  <span className="block text-[12px] text-foreground-muted">
                    {e.allDay || !e.startAt ? "All day" : DateTime.fromISO(e.startAt).setZone(tz).toFormat("h:mm a")}
                    {" · "}
                    {e.course?.courseCode ?? e.course?.name ?? e.contextName ?? "Canvas event"}
                  </span>
                  {e.location && (
                    <span className="mt-0.5 flex items-center gap-1 text-[12px] text-foreground-subtle">
                      <MapPin className="size-3" /> {e.location}
                    </span>
                  )}
                </span>
              </a>
            ))}
          </div>
        )}
        {selectedItems.length === 0 && selectedEvents.length === 0 ? (
          <p className="glass rounded-[var(--radius-lg)] p-6 text-center text-sm text-foreground-muted">
            Nothing due this day.
          </p>
        ) : selectedItems.length === 0 ? null : (
          <RowList key={selected} className="page-in glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
            {selectedItems.map((a) => (
                <AssignmentRow
                  key={a.id}
                  assignment={a}
                  timezone={tz}
                  compact
                  onToggleComplete={toggleComplete}
                  onToggleStar={toggleStar}
                  onUpdated={(id, patch) => update(id, patch)}
                />
            ))}
          </RowList>
        )}
        <GoogleCalendarWidget timezone={tz} selectedDate={selected} />
        <ExternalCalendarsWidget timezone={tz} selectedDate={selected} />
      </div>
    </div>
  );
}
