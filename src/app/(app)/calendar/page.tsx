"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, CalendarDays, CalendarRange, LayoutGrid, Plus } from "lucide-react";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { type TimelineItem } from "@/components/calendar/day-view";
import { TimeGrid } from "@/components/calendar/time-grid";
import { NewEventDialog } from "@/components/calendar/new-event-dialog";
import { EventDetailDialog, ItemDetails } from "@/components/calendar/event-detail-dialog";
import { AgendaList, useCalendarItems } from "@/components/calendar/calendar-data";
import { useAssignmentActions } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type View = "week" | "month" | "day";

export default function CalendarPage() {
  const { assignments, timezone, isLoading, toggleComplete } = useAssignmentActions();
  const tz = timezone ?? "America/New_York";
  const router = useRouter();
  const pathname = usePathname();
  const [view, setView] = useState<View>("week");
  // The chosen date is kept as a plain date and rebuilt in the student's
  // timezone every render — building it before the timezone had loaded left
  // the grid on New York time, three hours off the events.
  const [anchorKey, setAnchorKey] = useState(() => DateTime.now().toISODate()!);
  const anchor = DateTime.fromISO(anchorKey, { zone: tz });
  const setAnchor = (next: DateTime | ((a: DateTime) => DateTime)) => setAnchorKey((key) => (typeof next === "function" ? next(DateTime.fromISO(key, { zone: tz })) : next).toISODate()!);
  const [dir, setDir] = useState<1 | -1>(1);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [newEventAt, setNewEventAt] = useState<DateTime | null>(null);
  // What the side panel shows: the selected event/assignment, or a day's list.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isWide = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true
  );

  const openAssignment = useCallback((id: string) => router.push(`${pathname}?assignment=${id}`, { scroll: false }), [router, pathname]);
  const byDay = useCalendarItems({ tz, assignments, onOpenAssignment: openAssignment, onToggleAssignment: toggleComplete });
  const itemsOn = useCallback((d: DateTime): TimelineItem[] => byDay.get(d.toISODate()!) ?? [], [byDay]);
  const [todayKey] = useState(() => DateTime.now().toISODate()!);
  const today = DateTime.fromISO(todayKey, { zone: tz });
  const [panelDayKey, setPanelDayKey] = useState(todayKey);
  const panelDay = view === "day" ? anchor : DateTime.fromISO(panelDayKey, { zone: tz });
  const selected = useMemo(() => {
    if (!selectedId) return null;
    for (const list of byDay.values()) {
      const hit = list.find((i) => i.id === selectedId);
      if (hit) return hit;
    }
    return null;
  }, [byDay, selectedId]);
  function select(item: TimelineItem) {
    setSelectedId(item.id);
    setPanelDayKey((item.due ? item.end : item.start).toISODate()!);
  }
  function showDay(d: DateTime) {
    setSelectedId(null);
    setPanelDayKey(d.toISODate()!);
  }

  function startEvent(at: DateTime | null) {
    setNewEventAt(at);
    setNewEventOpen(true);
  }
  function move(step: 1 | -1) {
    setDir(step);
    setAnchor((a) => (view === "month" ? a.plus({ months: step }).startOf("month") : a.plus({ days: view === "week" ? 7 * step : step })));
  }
  function goToday() {
    setDir(today >= anchor ? 1 : -1);
    setAnchor(today);
  }
  function openDay(d: DateTime) {
    setDir(d >= anchor ? 1 : -1);
    setAnchor(d);
    setView("day");
  }

  // ← → to move, T for today — when you're not typing.
  const keys = useRef({ move, goToday });
  useEffect(() => {
    keys.current = { move, goToday };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if (e.key === "ArrowLeft") keys.current.move(-1);
      else if (e.key === "ArrowRight") keys.current.move(1);
      else if (e.key.toLowerCase() === "t") keys.current.goToday();
      else if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Weeks run Sunday → Saturday, like Apple and Google Calendar.
  const weekStart = anchor.minus({ days: anchor.weekday % 7 });
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart.plus({ days: i })), [weekStart]);
  const weekEnd = weekStart.plus({ days: 6 });
  const title =
    view === "month"
      ? anchor.toFormat("LLLL yyyy")
      : view === "week"
        ? weekEnd.month === weekStart.month
          ? weekStart.toFormat("LLLL yyyy")
          : `${weekStart.toFormat("LLL")} – ${weekEnd.toFormat("LLL yyyy")}`
        : anchor.toFormat("cccc, LLLL d");
  const weekLoad = weekDays.reduce((n, d) => n + itemsOn(d).filter((i) => i.due && !i.due.done).length, 0);
  const subtitle =
    view === "week"
      ? weekLoad
        ? `${weekLoad} assignment${weekLoad === 1 ? "" : "s"} due in these 7 days`
        : "Nothing due in these 7 days"
      : view === "day"
        ? anchor.hasSame(today, "day")
          ? "Today"
          : (anchor.toRelativeCalendar({ base: today }) ?? "")
        : "Tap any day to see everything on it";

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="h-16 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      {/* One toolbar for every view. */}
      <div className="glass flex flex-wrap items-center gap-3 rounded-[var(--radius-xl)] px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 key={`${view}-${anchor.toISODate()}`} className="cal-title truncate text-[20px] font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-[12.5px] text-foreground-muted">{subtitle.charAt(0).toUpperCase() + subtitle.slice(1)}</p>
        </div>
        <SlidingSegment
          size="sm"
          value={view}
          onChange={setView}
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
        <button
          onClick={() => startEvent(null)}
          className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
        >
          <Plus className="size-4" /> <span className="hidden sm:inline">New event</span>
        </button>
      </div>

      {/* The calendar, with a side panel that shows whatever you click. */}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          {view === "week" && (
            <div key={`w-${weekStart.toISODate()}`} className={cn("glass flex h-[calc(100dvh-14rem)] min-h-[520px] flex-col rounded-[var(--radius-xl)] p-2 sm:p-3", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
              <TimeGrid days={weekDays} itemsOn={itemsOn} tz={tz} onSlot={startEvent} onPickDay={showDay} onOpenEvent={select} selectedId={selectedId} />
            </div>
          )}
          {view === "month" && <MonthView anchor={anchor} today={today} itemsOn={itemsOn} dir={dir} onPick={showDay} selectedDay={panelDayKey} />}
          {view === "day" && (
            <div key={`d-${anchor.toISODate()}`} className={cn("glass flex h-[calc(100dvh-14rem)] min-h-[520px] flex-col rounded-[var(--radius-xl)] p-2 sm:p-3", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
              <TimeGrid days={[anchor]} itemsOn={itemsOn} tz={tz} onSlot={startEvent} onOpenEvent={select} selectedId={selectedId} />
            </div>
          )}
        </div>

        <aside className="glass sticky top-4 hidden h-[calc(100dvh-14rem)] min-h-[520px] w-[21rem] shrink-0 flex-col overflow-hidden rounded-[var(--radius-xl)] lg:flex xl:w-[23rem]">
          <MiniMonth
            tz={tz}
            today={today}
            selected={panelDay}
            itemsOn={itemsOn}
            onPick={(d) => {
              setDir(d >= anchor ? 1 : -1);
              setAnchor(d);
              showDay(d);
            }}
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selected ? selected.id : `day-${panelDay.toISODate()}`}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              className="flex min-h-0 flex-1 flex-col"
            >
              {selected ? (
                <>
                  <button
                    onClick={() => setSelectedId(null)}
                    className="flex shrink-0 items-center gap-1 px-4 pt-3 text-[12.5px] font-semibold text-foreground-muted transition-colors hover:text-foreground"
                  >
                    <ChevronLeft className="size-4" /> {panelDay.hasSame(today, "day") ? "Today" : panelDay.toFormat("cccc, LLL d")}
                  </button>
                  <ItemDetails item={selected} />
                </>
              ) : (
                <DayPanel day={panelDay} today={today} items={itemsOn(panelDay)} onSelect={select} onNewEvent={() => startEvent(panelDay.set({ hour: 9 }))} onOpenDay={view === "day" ? undefined : () => openDay(panelDay)} />
              )}
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>

      {/* Phones have no room for the panel — details open in a window. */}
      <EventDetailDialog item={!isWide ? selected : null} onClose={() => setSelectedId(null)} />
      <NewEventDialog open={newEventOpen} onOpenChange={setNewEventOpen} at={newEventAt} tz={tz} />
    </div>
  );
}

/** A little month in the side panel: tap a date to jump there. Dots mark
 * days with something on them. */
function MiniMonth({ tz, today, selected, itemsOn, onPick }: { tz: string; today: DateTime; selected: DateTime; itemsOn: (d: DateTime) => TimelineItem[]; onPick: (d: DateTime) => void }) {
  const [monthKey, setMonthKey] = useState(() => selected.startOf("month").toISODate()!);
  const [seen, setSeen] = useState(selected.toISODate());
  // Follow the selected day into its month.
  if (seen !== selected.toISODate()) {
    setSeen(selected.toISODate());
    setMonthKey(selected.startOf("month").toISODate()!);
  }
  const month = DateTime.fromISO(monthKey, { zone: tz });
  const start = month.minus({ days: month.weekday % 7 });
  const days = Array.from({ length: 42 }, (_, i) => start.plus({ days: i }));
  return (
    <div className="shrink-0 border-b border-border/60 px-4 pb-3 pt-3.5">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[13.5px] font-semibold text-foreground">{month.toFormat("LLLL yyyy")}</span>
        <span className="flex">
          <button onClick={() => setMonthKey(month.minus({ months: 1 }).toISODate()!)} aria-label="Previous month" className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={() => setMonthKey(month.plus({ months: 1 }).toISODate()!)} aria-label="Next month" className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
            <ChevronRight className="size-4" />
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-[10.5px] font-semibold text-foreground-subtle">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="py-0.5">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map((d) => {
          const isSel = d.hasSame(selected, "day");
          const isToday = d.hasSame(today, "day");
          const items = itemsOn(d);
          const due = items.some((i) => i.due && !i.due.done);
          return (
            <button
              key={d.toISODate()}
              onClick={() => onPick(d)}
              className={cn(
                "relative mx-auto flex size-8 items-center justify-center rounded-full text-[12.5px] tabular-nums transition-[background-color,color,transform] duration-200 active:scale-90",
                isSel ? "bg-accent font-bold text-accent-foreground shadow-[0_4px_12px_-4px_var(--accent)]" : isToday ? "font-bold text-accent hover:bg-accent-soft" : d.month === month.month ? "text-foreground hover:bg-overlay-hover" : "text-foreground-subtle/60 hover:bg-overlay-hover"
              )}
            >
              {d.day}
              {items.length > 0 && !isSel && <span className={cn("absolute bottom-0.5 size-1 rounded-full", due ? "bg-accent" : "bg-foreground-subtle/60")} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The side panel's default: everything on one day, in time order. */
function DayPanel({ day, today, items, onSelect, onNewEvent, onOpenDay }: { day: DateTime; today: DateTime; items: TimelineItem[]; onSelect: (i: TimelineItem) => void; onNewEvent: () => void; onOpenDay?: () => void }) {
  const events = items.filter((i) => !i.due).length;
  const open = items.filter((i) => i.due && !i.due.done).length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pb-3 pt-5">
        <p className={cn("text-[11.5px] font-semibold uppercase tracking-wide", day.hasSame(today, "day") ? "text-accent" : "text-foreground-subtle")}>
          {day.hasSame(today, "day") ? "Today" : day.toFormat("cccc")}
        </p>
        <h3 className="text-[22px] font-semibold tracking-tight text-foreground">{day.toFormat("LLLL d")}</h3>
        <p className="mt-0.5 text-[12.5px] text-foreground-muted">
          {[events && `${events} event${events === 1 ? "" : "s"}`, open && `${open} due`].filter(Boolean).join(" · ") || "Nothing scheduled"}
        </p>
        <div className="mt-3 flex gap-2">
          <button onClick={onNewEvent} className="glass-control flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-foreground transition-[filter] hover:brightness-[1.03]">
            <Plus className="size-3.5" /> Event
          </button>
          {onOpenDay && (
            <button onClick={onOpenDay} className="flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft">
              Day view <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-border/60 px-2.5 py-2.5">
        {items.length ? <AgendaList items={items} onOpenEvent={onSelect} /> : <p className="py-12 text-center text-[13px] text-foreground-subtle">A free day.</p>}
      </div>
    </div>
  );
}

/** The month grid: each day shows its first few items in their colors;
 * tapping a day shows it in the side panel. */
function MonthView({ anchor, today, itemsOn, dir, onPick, selectedDay }: { anchor: DateTime; today: DateTime; itemsOn: (d: DateTime) => TimelineItem[]; dir: 1 | -1; onPick: (d: DateTime) => void; selectedDay: string }) {
  const monthStart = anchor.startOf("month");
  // Weeks start on Sunday (Luxon's weeks start on Monday).
  const gridStart = monthStart.minus({ days: monthStart.weekday % 7 });
  const weeks = Math.ceil((monthStart.endOf("month").startOf("day").diff(gridStart, "days").days + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => gridStart.plus({ days: i }));
  return (
    <div key={`m-${monthStart.toISODate()}`} className={cn("glass rounded-[var(--radius-xl)] p-3 sm:p-4", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
      <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const items = itemsOn(d);
          const inMonth = d.month === monthStart.month;
          const isToday = d.hasSame(today, "day");
          return (
            <button
              key={d.toISODate()}
              onClick={() => onPick(d)}
              className={cn(
                "cal-cell flex min-h-[5.5rem] flex-col gap-1 overflow-hidden rounded-[12px] p-1.5 text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-px active:scale-[0.98] sm:min-h-[7.5rem]",
                !inMonth && "opacity-40",
                isToday && "shadow-[0_0_0_2px_var(--accent)]",
                d.toISODate() === selectedDay && !isToday && "shadow-[0_0_0_2px_var(--foreground-subtle)]"
              )}
            >
              <span className={cn("flex size-6 items-center justify-center rounded-full text-[12.5px] font-semibold tabular-nums", isToday ? "bg-accent text-accent-foreground" : "text-foreground")}>{d.day}</span>
              <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                {items.slice(0, 3).map((i) => (
                  <span
                    key={i.id}
                    className={cn("flex min-w-0 items-center gap-1 rounded-[6px] px-1.5 py-[2px] text-[10.5px] font-medium leading-tight text-foreground", i.due?.done && "line-through opacity-60")}
                    style={{ background: `color-mix(in srgb, ${i.color} 15%, transparent)`, boxShadow: `inset 2px 0 0 ${i.color}` }}
                  >
                    <span className="truncate">{i.title}</span>
                  </span>
                ))}
                {items.length > 3 && <span className="px-1 text-[10.5px] font-semibold text-foreground-subtle">+{items.length - 3} more</span>}
              </span>
              <span className="flex flex-wrap gap-1 sm:hidden">
                {items.slice(0, 5).map((i) => (
                  <span key={i.id} className="size-1.5 rounded-full" style={{ background: i.color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
