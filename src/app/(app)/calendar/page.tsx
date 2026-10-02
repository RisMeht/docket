"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, CalendarDays, CalendarRange, LayoutGrid, Plus, Sparkles } from "lucide-react";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { DayView, type TimelineItem } from "@/components/calendar/day-view";
import { NewEventDialog } from "@/components/calendar/new-event-dialog";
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
  const [anchor, setAnchor] = useState<DateTime>(() => DateTime.now().setZone(tz).startOf("day"));
  const [dir, setDir] = useState<1 | -1>(1);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [newEventAt, setNewEventAt] = useState<DateTime | null>(null);

  const openAssignment = useCallback((id: string) => router.push(`${pathname}?assignment=${id}`, { scroll: false }), [router, pathname]);
  const byDay = useCalendarItems({ tz, assignments, onOpenAssignment: openAssignment, onToggleAssignment: toggleComplete });
  const itemsOn = (d: DateTime): TimelineItem[] => byDay.get(d.toISODate()!) ?? [];
  const [today] = useState<DateTime>(() => DateTime.now().setZone(tz).startOf("day"));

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
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => anchor.plus({ days: i })), [anchor]);
  const weekEnd = anchor.plus({ days: 6 });
  const title =
    view === "month" ? anchor.toFormat("LLLL yyyy") : view === "week" ? `${anchor.toFormat("LLL d")} – ${weekEnd.toFormat(weekEnd.month === anchor.month ? "d" : "LLL d")}` : anchor.toFormat("cccc, LLLL d");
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

      {view === "week" && (
        // Seven day cards, everything for each day in time order. One page,
        // one scroll — nothing tucked away in separate boxes.
        <div key={`w-${anchor.toISODate()}`} className={cn("grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
          {weekDays.map((d) => {
            const items = itemsOn(d);
            const isToday = d.hasSame(today, "day");
            const due = items.filter((i) => i.due && !i.due.done).length;
            return (
              <section
                key={d.toISODate()}
                className={cn("glass group/day relative flex min-h-48 min-w-0 flex-col rounded-[var(--radius-xl)] p-2", isToday && "shadow-[0_0_0_2px_var(--accent),0_12px_30px_-14px_var(--accent)]")}
              >
                <header className="mb-1.5 flex items-center gap-2 px-1.5 pt-0.5">
                  <button onClick={() => openDay(d)} className="flex items-baseline gap-1.5 rounded-[8px] text-left transition-opacity hover:opacity-75" title="Open this day">
                    <span className={cn("text-[11.5px] font-semibold uppercase tracking-wide", isToday ? "text-accent" : "text-foreground-subtle")}>{d.toFormat("ccc")}</span>
                    <span className={cn("text-[22px] font-semibold leading-none tabular-nums", isToday ? "text-accent" : "text-foreground")}>{d.day}</span>
                  </button>
                  <span className="flex-1" />
                  {due > 0 && (
                    <span title={`${due} due`} className={cn("flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-bold tabular-nums", isToday ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted")}>
                      {due}
                    </span>
                  )}
                  <button
                    onClick={() => startEvent(d.set({ hour: 9 }))}
                    aria-label={`New event on ${d.toFormat("cccc")}`}
                    className="flex size-6 items-center justify-center rounded-full text-foreground-subtle opacity-0 transition-[opacity,background-color] hover:bg-overlay-hover hover:text-foreground group-hover/day:opacity-100"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </header>
                {items.length ? (
                  <AgendaList items={items} compact />
                ) : (
                  <p className="flex flex-1 items-center justify-center gap-1.5 py-6 text-[12px] text-foreground-subtle">
                    <Sparkles className="size-3.5" /> Free day
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {view === "month" && <MonthView anchor={anchor} today={today} itemsOn={itemsOn} dir={dir} onPick={openDay} />}

      {view === "day" && (
        <div key={`d-${anchor.toISODate()}`} className={cn("grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]", dir === 1 ? "cal-slide-next" : "cal-slide-prev")}>
          <div className="glass flex h-[min(76vh,900px)] flex-col rounded-[var(--radius-xl)] p-3 sm:p-4">
            <DayView day={anchor} items={itemsOn(anchor)} tz={tz} onSlot={startEvent} />
          </div>
          <aside className="glass h-fit rounded-[var(--radius-xl)] p-3">
            <p className="px-2 pb-2 pt-1 text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">Everything this day</p>
            {itemsOn(anchor).length ? <AgendaList items={itemsOn(anchor)} /> : <p className="px-2 py-8 text-center text-[13px] text-foreground-subtle">Nothing on this day.</p>}
          </aside>
        </div>
      )}

      <NewEventDialog open={newEventOpen} onOpenChange={setNewEventOpen} at={newEventAt} tz={tz} />
    </div>
  );
}

/** The month grid: each day shows its first few items in their colors;
 * tapping a day opens it. */
function MonthView({ anchor, today, itemsOn, dir, onPick }: { anchor: DateTime; today: DateTime; itemsOn: (d: DateTime) => TimelineItem[]; dir: 1 | -1; onPick: (d: DateTime) => void }) {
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
                isToday && "shadow-[0_0_0_2px_var(--accent)]"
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
