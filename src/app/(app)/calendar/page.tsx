"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, MapPin, CheckCircle2, CalendarDays, CalendarRange, LayoutGrid, ArrowRight, Plus } from "lucide-react";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { DayView, WeekView, type TimelineItem } from "@/components/calendar/day-view";
import { NewEventDialog } from "@/components/calendar/new-event-dialog";
import { useIcsEvents } from "@/lib/ics-events";
import { fetcher } from "@/lib/types";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList } from "@/components/motion/presence";
import { GoogleCalendarWidget } from "@/components/calendar/google-calendar-widget";
import { ExternalCalendarsWidget } from "@/components/calendar/external-calendars-widget";
import { useAssignmentActions, useCanvasEvents, useIcsCalendars, useMe, type CanvasEventDTO } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function CalendarPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const tz = timezone ?? "America/New_York";
  const [cursor, setCursor] = useState(() => DateTime.now().setZone(tz).startOf("month"));
  const [selected, setSelected] = useState<string | null>(DateTime.now().setZone(tz).toISODate());
  const [view, setView] = useState<"week" | "month" | "day">("week");
  const [newEventAt, setNewEventAt] = useState<DateTime | null>(null);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const startEvent = (at: DateTime | null) => {
    setNewEventAt(at);
    setNewEventOpen(true);
  };
  // Which way the last move went, so the new month/day slides in from that side.
  const [dir, setDir] = useState<1 | -1>(1);
  const router = useRouter();
  const pathname = usePathname();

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

  // Everything with a time on it, for the day view.
  const { data: me } = useMe();
  const googleOn = Boolean(me?.googleCalendarConnection);
  const { data: google } = useSWR<{ events: { id: string; title: string; start: string | null; end: string | null; allDay: boolean; htmlLink: string | null; location?: string | null; calendar?: string; color?: string | null }[] }>(
    googleOn ? "/api/google-calendar/events" : null,
    fetcher,
    { refreshInterval: 5 * 60_000 }
  );
  // Google events by day for the month grid — every calendar, past days
  // included; multi-day all-day events appear on each day they cover.
  const googleByDay = useMemo(() => {
    const map = new Map<string, { id: string; title: string; color: string }[]>();
    const add = (key: string, item: { id: string; title: string; color: string }) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    };
    for (const e of google?.events ?? []) {
      if (!e.start) continue;
      const item = { id: `g-${e.id}`, title: e.title, color: e.color ?? "var(--accent)" };
      if (e.allDay) {
        let d = DateTime.fromISO(e.start.slice(0, 10), { zone: tz });
        const end = e.end ? DateTime.fromISO(e.end.slice(0, 10), { zone: tz }) : d.plus({ days: 1 });
        for (let i = 0; d < end && i < 31; i++, d = d.plus({ days: 1 })) add(d.toISODate()!, item);
      } else {
        const key = DateTime.fromISO(e.start).setZone(tz).toISODate();
        if (key) add(key, item);
      }
    }
    return map;
  }, [google, tz]);
  const { connections } = useIcsCalendars();
  const { data: ics } = useIcsEvents(connections.length > 0);

  const dayKey = selected ?? DateTime.now().setZone(tz).toISODate()!;
  const day = DateTime.fromISO(dayKey, { zone: tz });
  // Everything happening on one day: events from every calendar, plus
  // assignments as "due" items.
  const itemsFor = useCallback((dayKey: string): TimelineItem[] => {
    const out: TimelineItem[] = [];
    const onDay = (d: DateTime) => d.isValid && d.setZone(tz).toISODate() === dayKey;
    const span = (start: DateTime, end: DateTime | null) => (end && end > start ? end : start.plus({ hours: 1 }));
    for (const e of google?.events ?? []) {
      if (!e.start) continue;
      const st = e.allDay ? DateTime.fromISO(e.start.slice(0, 10), { zone: tz }) : DateTime.fromISO(e.start).setZone(tz);
      if (!onDay(st)) continue;
      out.push({ id: `g-${e.id}`, title: e.title, start: st, end: span(st, e.end ? DateTime.fromISO(e.end).setZone(tz) : null), allDay: e.allDay, color: e.color ?? "var(--accent)", source: e.calendar ?? "Google Calendar", location: e.location, href: e.htmlLink });
    }
    for (const e of ics?.events ?? []) {
      const st = e.allDay ? DateTime.fromISO(e.start.slice(0, 10), { zone: tz }) : DateTime.fromISO(e.start).setZone(tz);
      if (!onDay(st)) continue;
      out.push({ id: `i-${e.id}`, title: e.title, start: st, end: span(st, e.end ? DateTime.fromISO(e.end).setZone(tz) : null), allDay: e.allDay, color: "#8b5cf6", source: e.calendarLabel, location: e.location });
    }
    for (const e of eventsByDay.get(dayKey) ?? []) {
      const st = DateTime.fromISO(e.startAt!).setZone(tz);
      out.push({ id: `c-${e.id}`, title: e.title, start: st, end: span(st, e.endAt ? DateTime.fromISO(e.endAt).setZone(tz) : null), allDay: e.allDay, color: e.course?.color ?? "var(--accent)", source: e.course?.courseCode ?? e.contextName ?? "Canvas", location: e.location, href: e.htmlUrl });
    }
    for (const a of byDay.get(dayKey) ?? []) {
      const due = DateTime.fromISO(a.dueAt!).setZone(tz);
      out.push({
        id: `a-${a.id}`,
        title: a.name,
        start: due.minus({ minutes: 30 }),
        end: due,
        allDay: false,
        color: a.status === "missing" || a.status === "overdue" ? "var(--danger)" : a.course.color,
        source: a.course.courseCode ?? a.course.name,
        due: {
          done: a.status === "completed" || a.status === "excused",
          onOpen: () => router.push(`${pathname}?assignment=${a.id}`, { scroll: false }),
          onToggle: () => toggleComplete(a.id, !(a.status === "completed" || a.status === "excused")),
        },
      });
    }
    return out;
  }, [google, ics, eventsByDay, byDay, tz, router, pathname, toggleComplete]);
  const timeline = useMemo(() => (view === "day" ? itemsFor(dayKey) : []), [view, itemsFor, dayKey]);
  const weekDays = useMemo(
    () => (view === "week" ? Array.from({ length: 7 }, (_, i) => { const date = day.plus({ days: i }); return { date, items: itemsFor(date.toISODate()!) }; }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, itemsFor, dayKey]
  );

  function move(step: 1 | -1) {
    setDir(step);
    if (view === "month") setCursor((c) => c.plus({ months: step }));
    else {
      const next = day.plus({ days: view === "week" ? 7 * step : step });
      setSelected(next.toISODate());
      setCursor(next.startOf("month"));
    }
  }
  function goToday() {
    const now = DateTime.now().setZone(tz);
    setDir(now >= (view === "month" ? cursor : day) ? 1 : -1);
    setCursor(now.startOf("month"));
    setSelected(now.toISODate());
  }
  // ← → to move, T for today — when you're not typing.
  const keys = useRef({ move, goToday });
  useEffect(() => {
    keys.current = { move, goToday };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, [contenteditable], [role=dialog]")) return;
      if (e.key === "ArrowLeft") keys.current.move(-1);
      else if (e.key === "ArrowRight") keys.current.move(1);
      else if (e.key.toLowerCase() === "t") keys.current.goToday();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
        <div className="mb-3 flex flex-wrap items-center gap-2 px-1">
          <h2 key={view === "month" ? cursor.toISODate() : `${view}-${dayKey}`} className="cal-title min-w-0 flex-1 truncate text-[18px] font-semibold tracking-tight">
            {view === "month" ? cursor.toFormat("MMMM yyyy") : view === "week" ? (
              <>
                {day.toFormat("LLL d")} – {day.plus({ days: 6 }).toFormat(day.plus({ days: 6 }).month === day.month ? "d" : "LLL d")}
                <span className="font-medium text-foreground-muted"> · {day.toFormat("yyyy")}</span>
              </>
            ) : (
              <>
                {day.toFormat("cccc")}
                <span className="font-medium text-foreground-muted"> · {day.toFormat("LLLL d")}</span>
              </>
            )}
          </h2>
          <button
            onClick={() => startEvent(null)}
            className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
          >
            <Plus className="size-4" /> <span className="hidden sm:inline">New event</span>
          </button>
          <SlidingSegment
            size="sm"
            value={view}
            onChange={(v) => setView(v)}
            options={[
              { value: "week" as const, label: <><CalendarRange className="size-3.5" /> Week</> },
              { value: "month" as const, label: <><LayoutGrid className="size-3.5" /> Month</> },
              { value: "day" as const, label: <><CalendarDays className="size-3.5" /> Day</> },
            ]}
          />
          <div className="glass-control flex items-center rounded-full p-0.5">
            <button onClick={() => move(-1)} aria-label="Previous" className="flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              <ChevronLeft className="size-4" />
            </button>
            <button onClick={goToday} className="h-8 rounded-full px-3 text-[13px] font-semibold text-foreground transition-colors hover:bg-overlay-hover">
              Today
            </button>
            <button onClick={() => move(1)} aria-label="Next" className="flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        {view === "week" ? (
          <div key={`w-${dayKey}`} className={cn("flex min-h-[70vh] flex-1 flex-col lg:min-h-0", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
            <WeekView days={weekDays} tz={tz} onSlot={startEvent} />
          </div>
        ) : view === "day" ? (
          <div key={`d-${dayKey}`} className={cn("flex min-h-[60vh] flex-1 flex-col lg:min-h-0", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
            <DayView day={day} items={timeline} tz={tz} onSlot={startEvent} />
          </div>
        ) : (
        <div key={`m-${cursor.toISODate()}`} className={cn("flex min-h-0 flex-1 flex-col", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-foreground-subtle">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="pb-1">{d}</div>
          ))}
        </div>
        <div className="grid min-h-0 grid-cols-7 gap-1 sm:gap-1.5 lg:flex-1 lg:[grid-template-rows:repeat(var(--weeks),minmax(0,1fr))]" style={{ ["--weeks" as string]: weeks }}>
            {days.map((d) => {
              const key = d.toISODate()!;
              const items = byDay.get(key) ?? [];
              const dayEvents = [
                ...(googleByDay.get(key) ?? []),
                ...(eventsByDay.get(key) ?? []).map((e) => ({ id: e.id, title: e.title, color: e.course?.color ?? "var(--accent)" })),
              ];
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
                  onDoubleClick={() => {
                    setSelected(key);
                    setView("day");
                  }}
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
                        <span key={e.id} className="flex min-w-0 items-center gap-1 rounded-[7px] px-1.5 py-[3px] text-[11px] font-medium leading-tight text-foreground" style={{ background: `color-mix(in srgb, ${e.color} 14%, transparent)`, boxShadow: `inset 2px 0 0 ${e.color}` }}>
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
        )}
      </div>

      {/* The week view has every assignment in it, so it gets the full width. */}
      <div className={cn("w-full shrink-0 lg:flex lg:min-h-0 lg:w-[18rem] xl:w-[22rem] lg:flex-col lg:overflow-y-auto lg:overscroll-contain lg:pb-4", view === "week" && "hidden lg:hidden")}>
        <div className="mb-2 flex items-center gap-2">
          <h3 className="glass-control inline-flex rounded-full px-4 py-1.5 text-[13.5px] font-semibold text-foreground">
            {view === "day" ? "Due this day" : selected ? DateTime.fromISO(selected).toFormat("EEEE, MMMM d") : "Select a day"}
          </h3>
          {view === "month" && selected && (
            <button onClick={() => setView("day")} className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft">
              Day view <ArrowRight className="size-3.5" />
            </button>
          )}
        </div>
        {view === "month" && selectedEvents.length > 0 && (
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
        {selectedItems.length === 0 && (view === "day" || selectedEvents.length === 0) ? (
          <p className="glass rounded-[var(--radius-lg)] p-6 text-center text-sm text-foreground-muted">
            Nothing due this day.
          </p>
        ) : selectedItems.length === 0 ? null : (
          <RowList key={selected} className="cal-list-in glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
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
        {view === "month" && (
          <>
            <GoogleCalendarWidget timezone={tz} selectedDate={selected} />
            <ExternalCalendarsWidget timezone={tz} selectedDate={selected} />
          </>
        )}
      </div>
      <NewEventDialog open={newEventOpen} onOpenChange={setNewEventOpen} at={newEventAt} tz={tz} />
    </div>
  );
}
