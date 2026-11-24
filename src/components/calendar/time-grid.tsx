"use client";
import { CALM_TRANSITION, MOTION, CALM_EASE } from "@/lib/motion";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { Check } from "@/components/icons";
import { layout, type TimelineItem } from "@/components/calendar/day-view";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

const HOUR = 60; // px per hour

/* "Show everything due" is a remembered setting (per device), so a student
   who wants every assignment in view sets it once. Read through
   useSyncExternalStore so server and client agree on the first render. */
const SHOW_ALL_KEY = "docket-cal-show-all";
const showAllListeners = new Set<() => void>();
function readShowAll() {
  try {
    return localStorage.getItem(SHOW_ALL_KEY) === "1";
  } catch {
    return false;
  }
}
function setShowAll(v: boolean) {
  try {
    localStorage.setItem(SHOW_ALL_KEY, v ? "1" : "0");
  } catch {
    // storage blocked: it still applies until the page reloads
  }
  memShowAll = v;
  showAllListeners.forEach((l) => l());
}
let memShowAll: boolean | null = null;
function useShowAll() {
  return useSyncExternalStore(
    (cb) => {
      showAllListeners.add(cb);
      return () => showAllListeners.delete(cb);
    },
    () => memShowAll ?? readShowAll(),
    () => false
  );
}
const timeLabel = (d: DateTime) => d.toFormat(d.minute ? "h:mm" : "h a").replace(" ", " ");

/**
 * The classic calendar grid (Apple / Google style): days across the top,
 * hours down the side, every event a solid block at its real time in its
 * calendar's color. All-day events and assignments due sit in a strip
 * above the grid. Used for both the week (7 columns) and a single day.
 */
export function TimeGrid({
  days,
  itemsOn,
  tz,
  onSlot,
  onPickDay,
  onOpenDay,
  onOpenEvent,
  selectedId,
  selectedDay,
  duesInGrid = false,
}: {
  days: DateTime[];
  itemsOn: (d: DateTime) => TimelineItem[];
  tz: string;
  onSlot?: (at: DateTime) => void;
  onPickDay?: (d: DateTime) => void;
  onOpenDay?: (d: DateTime) => void;
  onOpenEvent?: (item: TimelineItem) => void;
  selectedId?: string | null;
  /** The day shown in the side panel — highlighted so you can see which. */
  selectedDay?: string | null;
  /** No calendars connected: assignments go right into the grid at their
   * due time (there's nothing else to schedule around). With calendars,
   * they move up to the Due lane so they don't bury your events. */
  duesInGrid?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stripOpen = useShowAll();
  const [now, setNow] = useState(() => DateTime.now().setZone(tz));
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now().setZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);

  // Each day: timed events laid out side by side where they overlap, plus
  // the all-day events and assignments that go in the Due lane.
  const cols = useMemo(
    () =>
      days.map((date) => {
        const items = itemsOn(date);
        const dayStart = date.startOf("day");
        const hrs = (t: DateTime) => Math.max(0, Math.min(24, t.diff(dayStart, "hours").hours));
        // In-grid assignments get a 45-minute block ending at the due time.
        const asBlock = (i: TimelineItem) => ({ ...i, start: i.end.minus({ minutes: 45 }) });
        const gridDues = duesInGrid ? items.filter((i) => i.due && !i.allDay).map(asBlock) : [];
        const timed = layout([...items.filter((i) => !i.allDay && !i.due), ...gridDues]).map((t) => ({ ...t, top: hrs(t.item.start) }));
        const dues = items.filter((i) => i.due && (!duesInGrid || i.allDay)).sort((a, b) => a.end.toMillis() - b.end.toMillis());
        return { date, top: items.filter((i) => i.allDay && !i.due), timed, dues };
      }),
    [days, itemsOn, duesInGrid]
  );
  const template = `3.25rem repeat(${days.length}, minmax(0, 1fr))`;
  const showsToday = days.some((d) => d.hasSame(now, "day"));

  // Where the hours open: see below.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const starts = cols.flatMap((c) => c.timed.map((t) => t.top));
    const first = starts.length ? Math.min(...starts) - 0.5 : 7.5;
    // Today: open at "now" while something is still ahead today (the
    // evening's deadlines at 7 PM); once the day's schedule is over, open at
    // its first event so the day is on screen, not an empty evening.
    const nowH = now.hour + now.minute / 60;
    const todayCol = cols.find((c) => c.date.hasSame(now, "day"));
    const ahead = !!todayCol && todayCol.timed.some((t) => t.top >= nowH - 0.25);
    const target = showsToday && ahead ? nowH - 1.5 : first;
    el.scrollTop = Math.max(0, target * HOUR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.toISODate(), days.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className={cn("flex min-h-0 flex-1 flex-col", days.length > 1 && "min-w-[720px]")}>
        {/* Day headers: weekday over the date, left-aligned like a page of
            a planner. Today gets the accent; tap a day to see it beside. */}
        <div className="grid shrink-0 border-b border-border" style={{ gridTemplateColumns: template }}>
          <span />
          {days.map((d) => {
            const isToday = d.hasSame(now, "day");
            const weekend = d.weekday >= 6;
            return (
              <button
                key={d.toISODate()}
                data-plan-day={d.toISODate()}
                onClick={() => onPickDay?.(d)}
                onDoubleClick={() => onOpenDay?.(d)}
                disabled={!onPickDay}
                className={cn(
                  "relative flex items-baseline gap-1.5 border-l border-border px-2.5 pb-2.5 pt-3 text-left transition-colors first-of-type:border-l-0 enabled:hover:bg-overlay-hover",
                  weekend && "bg-overlay-hover/40"
                )}
              >
                {days.length > 1 && selectedDay === d.toISODate() && (
                  <motion.span
                    layoutId="week-sel"
                    aria-hidden
                    className="pointer-events-none absolute inset-x-1 bottom-0 h-[3px] rounded-full bg-accent"
                    transition={{ ...CALM_TRANSITION }}
                  />
                )}
                <span
                  className={cn(
                    "flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[18px] font-semibold tabular-nums tracking-tight",
                    isToday ? "bg-accent text-accent-foreground" : "text-foreground"
                  )}
                >
                  {d.day}
                </span>
                <span className={cn("text-[12px] font-semibold", isToday ? "text-accent" : "text-foreground-subtle")}>{d.toFormat("ccc")}</span>
              </button>
            );
          })}
        </div>

        {/* Two tidy lanes above the hours: all-day events, then what's due.
            Kept apart so a field trip never reads like an assignment.
            Single-line chips, so a busy day never pushes the schedule off
            screen. A lane only shows when some day in view has something. */}
        {/* Expanded, the lanes can get tall: they scroll on their own so the
            hours below always stay on screen. */}
        <div className={cn("shrink-0", stripOpen && "max-h-[min(46vh,440px)] overflow-y-auto overscroll-contain [scrollbar-width:thin]")}>
        {(
          [
            { key: "allday", label: "All day", pick: (c: (typeof cols)[number]) => c.top },
            { key: "due", label: "Due", pick: (c: (typeof cols)[number]) => c.dues },
          ] as const
        ).map((lane) =>
          cols.some((c) => lane.pick(c).length) ? (
            <div key={lane.key} className="grid shrink-0 border-b border-border" style={{ gridTemplateColumns: template }}>
              <span className="pr-2 pt-2.5 text-right text-[12px] font-semibold leading-tight text-foreground-subtle">{lane.label}</span>
              {cols.map((c) => {
                // Stable order: ticking one done fills its check in place rather
                // than sending it below the fold ("+N more").
                const list = lane.pick(c);
                const limit = stripOpen ? list.length : lane.key === "allday" ? 2 : 3;
                const shown = list.slice(0, limit);
                return (
                  <div
                    key={c.date.toISODate()}
                    className={cn(
                      "flex min-w-0 flex-col gap-[3px] border-l border-border px-1 py-1.5 transition-colors duration-300",
                      c.date.weekday >= 6 && "bg-overlay-hover/40",
                      days.length > 1 && selectedDay === c.date.toISODate() && "bg-accent/[0.06]"
                    )}
                  >
                    <AnimatePresence initial={false} mode="popLayout">
                      {shown.map((i) => (
                        <motion.div
                          key={i.id}
                          layout="position"
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                          className="min-w-0"
                        >
                          <LaneChip item={i} onOpenEvent={onOpenEvent} selected={selectedId === i.id} full={stripOpen} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    {list.length > limit && (
                      <button
                        onClick={() => setShowAll(true)}
                        className="rounded-[6px] px-1.5 py-0.5 text-left text-[11px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                      >
                        +{list.length - limit} more
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : null
        )}
        </div>
        {(stripOpen || cols.some((c) => c.dues.length > 3 || c.top.length > 2)) && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-b border-border px-3 py-1">
            <span className="text-[11px] text-foreground-subtle">{stripOpen ? "Showing everything due" : "Some days have more"}</span>
            <button
              onClick={() => setShowAll(!stripOpen)}
              aria-pressed={stripOpen}
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-accent transition-colors hover:bg-accent-soft"
            >
              {stripOpen ? "Show less" : "Show all"}
            </button>
          </div>
        )}

        {/* Hours */}
        <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <div className="relative grid" style={{ gridTemplateColumns: template, height: 24 * HOUR }}>
            <div className="relative">
              {Array.from({ length: 23 }, (_, h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] font-medium tabular-nums text-foreground-subtle" style={{ top: (h + 1) * HOUR }}>
                  {DateTime.fromObject({ hour: h + 1 }).toFormat("h a")}
                </span>
              ))}
            </div>
            {cols.map((c) => {
              const dayStart = c.date.startOf("day");
              const y = (t: DateTime) => Math.max(0, Math.min(24, t.diff(dayStart, "hours").hours)) * HOUR;
              const isToday = c.date.hasSame(now, "day");
              return (
                <div
                  key={c.date.toISODate()}
                  className={cn(
                    "relative border-l border-border transition-colors duration-300",
                    c.date.weekday >= 6 && "bg-overlay-hover/40",
                    days.length > 1 && selectedDay === c.date.toISODate() && "bg-accent/[0.06]",
                    onSlot && "cursor-pointer"
                  )}
                  onClick={(e) => {
                    if (!onSlot || e.target !== e.currentTarget) return;
                    const hours = (e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR;
                    onSlot(dayStart.plus({ minutes: Math.floor(hours * 2) * 30 }));
                  }}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h} className="pointer-events-none absolute inset-x-0 h-px bg-border/70" style={{ top: h * HOUR }} />
                  ))}
                  {c.timed.map(({ item, col, cols: n }, idx) => {
                    const top = y(item.start);
                    const height = Math.max(20, y(item.end) - top - 2);
                    const roomy = height >= 40;
                    if (item.due) {
                      const due = item.due;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={due.onOpen}
                          onKeyDown={(e) => e.key === "Enter" && due.onOpen()}
                          title={`${item.title} · due ${item.end.toFormat("h:mm a")} · ${item.source}`}
                          className={cn("cal-event grid-event due-block absolute flex cursor-pointer gap-1.5 overflow-hidden rounded-[7px] py-[3px] pl-2 pr-1.5 text-left transition-opacity duration-300", due.done && "opacity-55", selectedId === item.id && "is-selected")}
                          style={{
                            top: top + 1,
                            height,
                            left: `calc(${(col / n) * 100}% + 2px)`,
                            width: `calc(${100 / n}% - 4px)`,
                            animationDelay: `${Math.min(idx, 3) * 15}ms`,
                            ["--tag" as string]: item.color,
                          }}
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              due.onToggle?.();
                            }}
                            aria-label={due.done ? "Mark not done" : "Mark done"}
                            className={cn("mt-[2px] flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-300 active:scale-75", due.done ? "border-success bg-success text-white" : "border-current hover:bg-success/20")}
                          >
                            {due.done && <Check className="size-2" strokeWidth={4} />}
                          </button>
                          <span className="min-w-0">
                            <span className={cn("block truncate text-[12px] font-semibold leading-tight", due.done && "line-through")}>{item.title}</span>
                            {roomy && <span className="block truncate text-[11px] leading-tight opacity-75">Due {timeLabel(item.end)}</span>}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={item.id}
                        onClick={() => onOpenEvent?.(item)}
                        title={`${item.title}\n${item.start.toFormat("h:mm a")} – ${item.end.toFormat("h:mm a")}${item.location ? `\n${item.location}` : ""}\n${item.source}`}
                        className={cn("cal-event grid-event absolute overflow-hidden rounded-[7px] py-[3px] pl-2.5 pr-1.5 text-left", selectedId === item.id && "is-selected")}
                        style={{
                          top: top + 1,
                          height,
                          left: `calc(${(col / n) * 100}% + 2px)`,
                          width: `calc(${100 / n}% - 4px)`,
                          animationDelay: `${Math.min(idx, 3) * 15}ms`,
                          ["--tag" as string]: item.color,
                        }}
                      >
                        {roomy ? (
                          <>
                            <span className="block truncate text-[12px] font-semibold leading-tight">{item.title}</span>
                            <span className="block truncate text-[11px] leading-tight opacity-75">
                              {timeLabel(item.start)} – {timeLabel(item.end)}
                            </span>
                            {height >= 58 && item.location && <span className="block truncate text-[11px] leading-tight opacity-70">{item.location}</span>}
                          </>
                        ) : (
                          <span className="block truncate text-[12px] font-semibold leading-[16px]">
                            {item.title}
                            <span className="font-normal opacity-75"> {timeLabel(item.start)}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {isToday && (
                    <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: y(now) }}>
                      <span className="now-dot -ml-[5px] size-2.5 rounded-full bg-danger" />
                      <span className="h-[2px] flex-1 bg-danger" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One line in a day's Due lane: a check for assignments, a color bar for
 * all-day events. Never wraps. */
/** One line normally; with "Show all" on, titles wrap to two lines and
 * assignments show their due time, so the expanded lane reads as a list. */
function LaneChip({ item, onOpenEvent, selected, full }: { item: TimelineItem; onOpenEvent?: (item: TimelineItem) => void; selected?: boolean; full?: boolean }) {
  const due = item.due;
  if (!due) {
    return (
      <button
        onClick={() => onOpenEvent?.(item)}
        title={`${item.title} · ${item.source}`}
        className={cn("lane-chip grid-event flex min-w-0 items-center gap-1.5 rounded-[6px] px-1.5 py-[3px] text-left", selected && "is-selected")}
        style={{ ["--tag" as string]: item.color }}
      >
        <span className={cn("text-[12px] font-semibold", full ? "line-clamp-2 break-words" : "truncate")}>{item.title}</span>
      </button>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={due.onOpen}
      onKeyDown={(e) => e.key === "Enter" && due.onOpen()}
      title={`${item.title} · due ${item.end.toFormat("h:mm a")} · ${item.source}`}
      className={cn("group flex min-w-0 cursor-pointer gap-1.5 rounded-[6px] px-1 py-[3px]", full ? "items-start" : "items-center", " transition-[opacity,background-color] duration-300 hover:bg-overlay-hover", due.done && "opacity-50")}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          due.onToggle?.();
        }}
        aria-label={due.done ? "Mark not done" : "Mark done"}
        className={cn("flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px]", full && "mt-[2px]", " transition-[background-color,border-color,transform] duration-300 active:scale-75", due.done ? "border-success bg-success text-white" : "hover:bg-success/20")}
        style={due.done ? undefined : { borderColor: item.color }}
      >
        {due.done && <Check className="size-2" strokeWidth={4} />}
      </button>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[12px] font-medium text-foreground decoration-foreground-subtle transition-[text-decoration-color] duration-300", full ? "line-clamp-2 break-words" : "truncate", due.done ? "line-through" : "no-underline")}>{item.title}</span>
        {full && !item.allDay && <span className="block text-[11px] tabular-nums text-foreground-subtle">{item.end.toFormat("h:mm a")}</span>}
      </span>
    </div>
  );
}
