"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { MapPin, ClipboardCheck, Check } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface TimelineItem {
  id: string;
  title: string;
  start: DateTime;
  end: DateTime;
  allDay: boolean;
  color: string;
  /** "Google", "Canvas", a calendar name… */
  source: string;
  location?: string | null;
  description?: string | null;
  href?: string | null;
  /** Events only: the name a custom color is saved under. */
  colorKey?: string;
  /** The calendar's own color, before any class match or custom pick. */
  baseColor?: string;
  /** Events made in Docket: editable and deletable. */
  docket?: { id: string; onEdit: () => void };
  /** Events from Google, Canvas or a linked calendar: the keys used to
   * remove this one (or every one with its name) from the Docket calendar. */
  external?: { key: string; titleKey: string };
  /** What it is, for the Calendar's Show menu. */
  kind?: "assignment" | "task" | "event" | "canvas" | "docket" | "plan";
  /** A piece of an event that runs over several days: its real start and end. */
  whole?: { start: DateTime; end: DateTime };
  /** Assignments: drawn as a "due" chip ending at the due time. */
  due?: { done: boolean; onOpen: () => void; onToggle?: () => void };
}

export const HOUR = 60; // px per hour

/** Lay overlapping items side by side, like any good calendar. */
export function layout(items: TimelineItem[]) {
  const sorted = [...items].sort((a, b) => a.start.toMillis() - b.start.toMillis() || b.end.toMillis() - a.end.toMillis());
  const out: { item: TimelineItem; col: number; cols: number }[] = [];
  let cluster: { item: TimelineItem; col: number }[] = [];
  let clusterEnd = 0;
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    for (const c of cluster) out.push({ ...c, cols });
    cluster = [];
  };
  for (const item of sorted) {
    const s = item.start.toMillis();
    if (cluster.length && s >= clusterEnd) flush();
    const colEnds: number[] = [];
    for (const c of cluster) colEnds[c.col] = Math.max(colEnds[c.col] ?? 0, c.item.end.toMillis());
    let col = colEnds.findIndex((end) => end === undefined || end <= s);
    if (col === -1) col = colEnds.length;
    cluster.push({ item, col });
    clusterEnd = Math.max(clusterEnd, item.end.toMillis());
  }
  if (cluster.length) flush();
  return out;
}

export function DayView({ day, items, tz, onSlot }: { day: DateTime; items: TimelineItem[]; tz: string; onSlot?: (at: DateTime) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const dayStart = day.startOf("day");
  const isToday = dayStart.hasSame(DateTime.now().setZone(tz), "day");
  const [now, setNow] = useState(() => DateTime.now().setZone(tz));
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now().setZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);

  const allDay = items.filter((i) => i.allDay);
  const timed = useMemo(() => layout(items.filter((i) => !i.allDay)), [items]);
  const y = (t: DateTime) => Math.max(0, Math.min(24, t.diff(dayStart, "hours").hours)) * HOUR;

  // Open on the part of the day that matters: now (today), else the first
  // thing scheduled, else the start of the school day.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const first = timed[0]?.item.start;
    const target = isToday ? y(now) - 2 * HOUR : first ? y(first) - HOUR / 2 : 7.5 * HOUR;
    el.scrollTop = Math.max(0, target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayStart.toISODate()]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {allDay.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5 border-b border-border/60 pb-2 pl-14">
          {allDay.map((i) => (
            <a
              key={i.id}
              href={i.href ?? undefined}
              target={i.href ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="flex max-w-full items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[12px] font-semibold"
              style={{ color: i.color, background: `color-mix(in srgb, ${i.color} 14%, transparent)` }}
            >
              <span className="truncate">{i.title}</span>
            </a>
          ))}
        </div>
      )}

      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <div className="relative" style={{ height: 24 * HOUR }}>
          {/* Hour lines */}
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="absolute inset-x-0 flex" style={{ top: h * HOUR }}>
              <span className="-mt-[7px] w-12 shrink-0 pr-2 text-right text-[11px] font-medium tabular-nums text-foreground-subtle">
                {h === 0 ? "" : dayStart.set({ hour: h }).toFormat("h a")}
              </span>
              <span className="mt-0 h-px flex-1 bg-border/70" />
            </div>
          ))}

          {/* Events and due chips */}
          <div
            className={cn("absolute inset-y-0 left-14 right-1", onSlot && "cursor-copy")}
            onClick={(e) => {
              // Clicking empty space starts a new event at that half hour.
              if (!onSlot || e.target !== e.currentTarget) return;
              const hours = (e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR;
              onSlot(dayStart.plus({ minutes: Math.floor(hours * 2) * 30 }));
            }}
          >
            {timed.map(({ item, col, cols }) => {
              const top = y(item.start);
              const height = Math.max(item.due ? 26 : 22, y(item.end) - top - 2);
              const style = { top, height, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` };
              if (item.due) {
                return (
                  <button
                    key={item.id}
                    onClick={item.due.onOpen}
                    className={cn(
                      "day-item absolute flex items-center gap-1.5 overflow-hidden rounded-[9px] border border-dashed px-2 text-left text-[12px] font-semibold transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.98]",
                      item.due.done && "opacity-60"
                    )}
                    style={{ ...style, borderColor: item.color, color: "var(--foreground)", background: `color-mix(in srgb, ${item.color} 12%, var(--background))` }}
                  >
                    <ClipboardCheck className="size-3.5 shrink-0" style={{ color: item.color }} />
                    <span className={cn("min-w-0 truncate", item.due.done && "line-through")}>{item.title}</span>
                    <span className="ml-auto shrink-0 text-[11px] font-medium text-foreground-subtle">Due {item.end.toFormat(item.end.minute ? "h:mm a" : "h a")}</span>
                  </button>
                );
              }
              const short = height < 40;
              return (
                <a
                  key={item.id}
                  href={item.href ?? undefined}
                  target={item.href ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="day-item absolute flex flex-col overflow-hidden rounded-[10px] px-2.5 py-1 text-left transition-[filter] hover:brightness-[1.04]"
                  style={{ ...style, background: `color-mix(in srgb, ${item.color} 22%, var(--background))`, boxShadow: `inset 3px 0 0 ${item.color}` }}
                >
                  <span className={cn("truncate text-[13px] font-semibold text-foreground", short && "text-[12px]")}>
                    {item.title}
                    {short && <span className="font-medium text-foreground-muted"> · {item.start.toFormat("h:mm")}</span>}
                  </span>
                  {!short && (
                    <span className="truncate text-[11px] text-foreground-muted">
                      {item.start.toFormat("h:mm")} – {item.end.toFormat("h:mm a")}
                      {item.location && (
                        <>
                          {" · "}
                          <MapPin className="inline size-2.5 -translate-y-px" /> {item.location}
                        </>
                      )}
                    </span>
                  )}
                  {height > 70 && <span className="mt-auto truncate text-[11px] text-foreground-subtle">{item.source}</span>}
                </a>
              );
            })}
          </div>

          {/* Now */}
          {isToday && (
            <div className="pointer-events-none absolute left-12 right-0 z-10 flex items-center" style={{ top: y(now) }}>
              <span className="now-dot -ml-1.5 size-3 rounded-full bg-danger" />
              <span className="h-[2px] flex-1 bg-danger" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The week at a glance: seven columns, every assignment due that day as a
 * full card on top (tap to open, tick to finish), and the timed events of
 * every calendar laid out underneath.
 */
export function WeekView({ days, tz, onSlot }: { days: { date: DateTime; items: TimelineItem[] }[]; tz: string; onSlot?: (at: DateTime) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => DateTime.now().setZone(tz));
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now().setZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);
  const columns = useMemo(
    () =>
      days.map((d) => ({
        ...d,
        due: d.items.filter((i) => i.due).sort((a, b) => a.end.toMillis() - b.end.toMillis()),
        allDay: d.items.filter((i) => i.allDay && !i.due),
        timed: layout(d.items.filter((i) => !i.allDay && !i.due)),
      })),
    [days]
  );
  const anyAllDay = columns.some((c) => c.allDay.length > 0);

  // Start the grid around now (or the first event of the week).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const firsts = columns.flatMap((c) => c.timed.map((t) => t.item.start.hour + t.item.start.minute / 60));
    const target = columns.some((c) => c.date.hasSame(now, "day")) ? now.hour + now.minute / 60 - 1.5 : firsts.length ? Math.min(...firsts) - 0.5 : 7.5;
    el.scrollTop = Math.max(0, target * HOUR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.date.toISODate()]);

  const cols = "3rem repeat(7, minmax(0, 1fr))";
  return (
    <div className="-mx-1 flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className="flex min-h-0 min-w-[760px] flex-1 flex-col">
        {/* Day headers */}
        <div className="grid shrink-0 gap-1.5 pb-2" style={{ gridTemplateColumns: cols }}>
          <span />
          {columns.map((c) => {
            const today = c.date.hasSame(now, "day");
            const open = c.due.filter((d) => !d.due?.done).length;
            return (
              <div key={c.date.toISODate()} className="flex items-center gap-2 px-1">
                <span className={cn("text-[12px] font-semibold", today ? "text-accent" : "text-foreground-subtle")}>{c.date.toFormat("ccc")}</span>
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums",
                    today ? "bg-accent text-accent-foreground" : "text-foreground"
                  )}
                >
                  {c.date.day}
                </span>
                {open > 0 && <span className="ml-auto rounded-full bg-overlay-hover px-1.5 text-[11px] font-semibold tabular-nums text-foreground-muted">{open} due</span>}
              </div>
            );
          })}
        </div>

        {/* Due: every assignment, in full */}
        <div className="grid max-h-[42%] shrink-0 gap-1.5 overflow-y-auto border-b border-border/60 pb-2" style={{ gridTemplateColumns: cols }}>
          <span className="pt-1 text-right text-[12px] font-semibold text-foreground-subtle">Due</span>
          {columns.map((c) => (
            <div key={c.date.toISODate()} className="flex min-w-0 flex-col gap-1">
              {c.due.length === 0 && <span className="px-1 pt-1 text-[11px] text-foreground-subtle/70">—</span>}
              {c.due.map((i) => (
                <div
                  key={i.id}
                  role="button"
                  tabIndex={0}
                  onClick={i.due!.onOpen}
                  onKeyDown={(e) => e.key === "Enter" && i.due!.onOpen()}
                  className={cn("day-item group flex cursor-pointer gap-1.5 rounded-[10px] py-1.5 pl-2 pr-1.5 text-left transition-[filter,transform,scale] hover:brightness-[1.04] active:scale-[0.98]", i.due!.done && "opacity-55")}
                  style={{ background: `color-mix(in srgb, ${i.color} 15%, var(--background))`, boxShadow: `inset 3px 0 0 ${i.color}` }}
                >
                  {i.due!.onToggle && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        i.due!.onToggle!();
                      }}
                      aria-label={i.due!.done ? "Mark not done" : "Mark done"}
                      className={cn(
                        "mt-px flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors",
                        i.due!.done ? "border-success bg-success text-white" : "border-foreground-subtle hover:border-success"
                      )}
                    >
                      {i.due!.done && <Check className="size-2.5" strokeWidth={3.5} />}
                    </button>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={cn("line-clamp-3 text-[12px] font-semibold leading-snug text-foreground", i.due!.done && "line-through")}>{i.title}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-foreground-muted">
                      {i.end.hour === 23 && i.end.minute === 59 ? "11:59 PM" : i.end.toFormat(i.end.minute ? "h:mm a" : "h a")} · {i.source}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>

        {anyAllDay && (
          <div className="grid shrink-0 gap-1.5 border-b border-border/60 py-1.5" style={{ gridTemplateColumns: cols }}>
            <span className="pt-0.5 text-right text-[12px] font-semibold text-foreground-subtle">All day</span>
            {columns.map((c) => (
              <div key={c.date.toISODate()} className="flex min-w-0 flex-col gap-1">
                {c.allDay.map((i) => (
                  <a key={i.id} href={i.href ?? undefined} target={i.href ? "_blank" : undefined} rel="noopener noreferrer" className="truncate rounded-[7px] px-1.5 py-0.5 text-[11px] font-semibold" style={{ color: i.color, background: `color-mix(in srgb, ${i.color} 14%, transparent)` }}>
                    {i.title}
                  </a>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Timed events */}
        <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <div className="relative grid gap-1.5" style={{ gridTemplateColumns: cols, height: 24 * HOUR }}>
            <div className="relative">
              {Array.from({ length: 23 }, (_, h) => (
                <span key={h} className="absolute right-1.5 -mt-[7px] text-[11px] font-medium tabular-nums text-foreground-subtle" style={{ top: (h + 1) * HOUR }}>
                  {DateTime.fromObject({ hour: h + 1 }).toFormat("h a")}
                </span>
              ))}
            </div>
            {columns.map((c) => {
              const start = c.date.startOf("day");
              const y = (t: DateTime) => Math.max(0, Math.min(24, t.diff(start, "hours").hours)) * HOUR;
              const today = c.date.hasSame(now, "day");
              return (
                <div
                  key={c.date.toISODate()}
                  className={cn("relative rounded-[8px]", today && "bg-accent/[0.04]", onSlot && "cursor-copy")}
                  onClick={(e) => {
                    const el = e.target as HTMLElement;
                    if (!onSlot || (el !== e.currentTarget && el.parentElement !== e.currentTarget) || el.tagName === "A") return;
                    const hours = (e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR;
                    onSlot(start.plus({ minutes: Math.floor(hours * 2) * 30 }));
                  }}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h} className="absolute inset-x-0 h-px bg-border/60" style={{ top: h * HOUR }} />
                  ))}
                  {c.timed.map(({ item, col, cols: n }) => {
                    const top = y(item.start);
                    const height = Math.max(20, y(item.end) - top - 2);
                    return (
                      <a
                        key={item.id}
                        href={item.href ?? undefined}
                        target={item.href ? "_blank" : undefined}
                        rel="noopener noreferrer"
                        title={`${item.title} · ${item.start.toFormat("h:mm")}–${item.end.toFormat("h:mm a")} · ${item.source}`}
                        className="day-item absolute overflow-hidden rounded-[8px] px-1.5 py-0.5 transition-[filter] hover:brightness-[1.04]"
                        style={{ top, height, left: `calc(${(col / n) * 100}% + 1px)`, width: `calc(${100 / n}% - 2px)`, background: `color-mix(in srgb, ${item.color} 22%, var(--background))`, boxShadow: `inset 2px 0 0 ${item.color}` }}
                      >
                        <span className="block truncate text-[11px] font-semibold leading-tight text-foreground">{item.title}</span>
                        {height > 34 && <span className="block truncate text-[11px] text-foreground-muted">{item.start.toFormat("h:mm")} · {item.source}</span>}
                      </a>
                    );
                  })}
                  {today && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(now) }}>
                      <span className="now-dot -ml-1 size-2.5 rounded-full bg-danger" />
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
