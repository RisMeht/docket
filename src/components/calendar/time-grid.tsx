"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { Check } from "lucide-react";
import { layout, type TimelineItem } from "@/components/calendar/day-view";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AgendaList } from "@/components/calendar/calendar-data";

const HOUR = 60; // px per hour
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
  onOpenEvent,
  selectedId,
}: {
  days: DateTime[];
  itemsOn: (d: DateTime) => TimelineItem[];
  tz: string;
  onSlot?: (at: DateTime) => void;
  onPickDay?: (d: DateTime) => void;
  onOpenEvent?: (item: TimelineItem) => void;
  selectedId?: string | null;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [stripOpen, setStripOpen] = useState(false);
  const [now, setNow] = useState(() => DateTime.now().setZone(tz));
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now().setZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);

  // Where everything goes in each day. Classes and assignments only share
  // a column where they actually overlap in time — then the class takes the
  // left part and the assignment the right. Anything with the time to itself
  // gets the full width.
  const split = days.length === 1 ? 0.58 : 0.38;
  const cols = useMemo(
    () =>
      days.map((date) => {
        const items = itemsOn(date);
        const dayStart = date.startOf("day");
        const hrs = (t: DateTime) => Math.max(0, Math.min(24, t.diff(dayStart, "hours").hours));
        let bottom = -Infinity;
        const chips = items
          .filter((i) => i.due)
          .sort((a, b) => a.end.toMillis() - b.end.toMillis())
          .map((item) => {
            // Stack downward when several are due at once.
            const h = (item.due!.done ? 20 : 36) / HOUR;
            const top = Math.max(hrs(item.end) - h / 2, bottom + 2 / HOUR);
            bottom = top + h;
            return { item, top, h, shared: false };
          });
        const timed = layout(items.filter((i) => !i.allDay && !i.due)).map((t) => ({ ...t, top: hrs(t.item.start), end: hrs(t.item.end), shared: false }));
        const overlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;
        for (const c of chips) c.shared = timed.some((t) => overlap(t.top, Math.max(t.end, t.top + 18 / HOUR), c.top, c.top + c.h));
        // Squeezed cards get a third line, then everything re-stacks.
        bottom = -Infinity;
        for (const c of chips) {
          if (c.shared && !c.item.due!.done) c.h = 48 / HOUR;
          c.top = Math.max(hrs(c.item.end) - c.h / 2, bottom + 2 / HOUR);
          bottom = c.top + c.h;
        }
        for (const t of timed) t.shared = chips.some((c) => overlap(t.top, Math.max(t.end, t.top + 18 / HOUR), c.top, c.top + c.h));
        // Assignments live in each day's "due" pill, not the grid.
        const dues = items.filter((i) => i.due).sort((a, b) => a.end.toMillis() - b.end.toMillis());
        for (const t of timed) t.shared = false;
        return { date, top: items.filter((i) => i.allDay), timed, chips: [] as typeof chips, dues };
      }),
    [days, itemsOn]
  );
  const template = `3.25rem repeat(${days.length}, minmax(0, 1fr))`;
  const showsToday = days.some((d) => d.hasSame(now, "day"));

  // Open scrolled to now (or the first event, or the start of the school day).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const starts = cols.flatMap((c) => c.timed.map((t) => t.top));
    const target = showsToday ? now.hour + now.minute / 60 - 1.5 : starts.length ? Math.min(...starts) - 0.5 : 7.5;
    el.scrollTop = Math.max(0, target * HOUR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.toISODate(), days.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className={cn("flex min-h-0 flex-1 flex-col", days.length > 1 && "min-w-[720px]")}>
        {/* Day headers */}
        <div className="grid shrink-0 border-b border-border/70 pb-2" style={{ gridTemplateColumns: template }}>
          <span />
          {days.map((d) => {
            const isToday = d.hasSame(now, "day");
            return (
              <div key={d.toISODate()} className="flex flex-col items-center gap-1">
              <button
                onClick={() => onPickDay?.(d)}
                disabled={!onPickDay}
                className="flex flex-col items-center gap-0.5 rounded-[10px] px-2 py-1 transition-colors enabled:hover:bg-overlay-hover"
              >
                <span className={cn("text-[11px] font-semibold uppercase tracking-wide", isToday ? "text-accent" : "text-foreground-subtle")}>{d.toFormat("ccc")}</span>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-[17px] font-semibold tabular-nums",
                    isToday ? "bg-accent text-accent-foreground shadow-[0_4px_12px_-4px_var(--accent)]" : "text-foreground"
                  )}
                >
                  {d.day}
                </span>
              </button>
              </div>
            );
          })}
        </div>

        {/* Assignments: a strip at the top of each day — when they're due
            matters less than what's due, so they never crowd the schedule. */}
        {cols.some((c) => c.dues.length) && (
          <div className="grid shrink-0 border-b border-border/70 py-2" style={{ gridTemplateColumns: template }}>
            <span className="pr-2 pt-1.5 text-right text-[10px] font-semibold uppercase leading-tight tracking-wide text-foreground-subtle">due</span>
            {cols.map((c) => {
              const open = c.dues.filter((i) => !i.due!.done);
              const done = c.dues.filter((i) => i.due!.done);
              const list = [...open, ...done];
              const shown = list.slice(0, 4);
              return (
                <div key={c.date.toISODate()} className="flex min-w-0 flex-col gap-1 px-1">
                  {shown.map((i, idx) => (
                    <div
                      key={i.id}
                      role="button"
                      tabIndex={0}
                      onClick={i.due!.onOpen}
                      onKeyDown={(e) => e.key === "Enter" && i.due!.onOpen()}
                      title={`${i.title} · ${i.source}`}
                      className={cn("due-card grid-event flex cursor-pointer items-start gap-1.5 rounded-[9px] px-1.5 py-1", i.due!.done && "opacity-50")}
                      style={{ ["--tag" as string]: i.color, animationDelay: `${idx * 30}ms` }}
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          i.due!.onToggle?.();
                        }}
                        aria-label={i.due!.done ? "Mark not done" : "Mark done"}
                        className={cn("mt-[1px] flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px]", i.due!.done ? "border-success bg-success text-white" : "bg-background hover:bg-success/20")}
                        style={i.due!.done ? undefined : { borderColor: i.color }}
                      >
                        {i.due!.done && <Check className="size-2" strokeWidth={4} />}
                      </button>
                      <span className={cn("min-w-0 flex-1 text-[11px] font-semibold leading-[1.25] text-foreground", i.due!.done ? "truncate line-through" : "line-clamp-2")}>{i.title}</span>
                    </div>
                  ))}
                  {list.length > 4 && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="rounded-[8px] px-1.5 py-0.5 text-left text-[11px] font-semibold text-accent hover:bg-accent-soft">+{list.length - 4} more</button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-80 p-2">
                        <p className="px-2 pb-1.5 pt-1 text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">Due {c.date.toFormat("cccc, LLL d")}</p>
                        <AgendaList items={list} />
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* All-day events and assignments due */}
        {cols.some((c) => c.top.length) && (
          <div className={cn("grid shrink-0 overflow-y-auto border-b border-border/70 py-1.5", stripOpen ? "max-h-[40vh]" : "max-h-[8.5rem]")} style={{ gridTemplateColumns: template }}>
            <span className="pr-2 pt-1 text-right text-[10px] font-semibold uppercase leading-tight tracking-wide text-foreground-subtle">all-day</span>
            {cols.map((c) => (
              <div key={c.date.toISODate()} className="flex min-w-0 flex-col gap-[3px] border-l border-border/50 px-[3px]">
                {(stripOpen ? c.top : c.top.slice(0, 3)).map((i) =>
                  i.due ? (
                    <div
                      key={i.id}
                      role="button"
                      tabIndex={0}
                      onClick={i.due.onOpen}
                      onKeyDown={(e) => e.key === "Enter" && i.due!.onOpen()}
                      title={`${i.title} — due ${i.end.toFormat("h:mm a")} · ${i.source}`}
                      className={cn("flex min-w-0 cursor-pointer items-center gap-1 rounded-[6px] bg-background/70 px-1 py-[2px] shadow-[inset_0_0_0_1px_var(--border)] transition-colors hover:bg-overlay-hover", i.due.done && "opacity-55")}
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          i.due!.onToggle?.();
                        }}
                        aria-label={i.due.done ? "Mark not done" : "Mark done"}
                        className={cn("flex size-3 shrink-0 items-center justify-center rounded-full border-[1.5px]", i.due.done && "border-success bg-success text-white")}
                        style={i.due.done ? undefined : { borderColor: i.color }}
                      >
                        {i.due.done && <Check className="size-2" strokeWidth={4} />}
                      </button>
                      <span className={cn("truncate text-[11px] font-medium text-foreground", i.due.done && "line-through")}>{i.title}</span>
                    </div>
                  ) : (
                    <button
                      key={i.id}
                      onClick={() => onOpenEvent?.(i)}
                      title={`${i.title} · ${i.source}`}
                      className="grid-event truncate rounded-[6px] px-1.5 py-[2px] text-left text-[11px] font-semibold text-white"
                      style={{ background: i.color }}
                    >
                      {i.title}
                    </button>
                  )
                )}
                {c.top.length > 3 && (
                  <button onClick={() => setStripOpen((v) => !v)} className="rounded-[6px] px-1 text-left text-[10.5px] font-semibold text-foreground-subtle transition-colors hover:text-foreground">
                    {stripOpen ? "Show less" : `+${c.top.length - 3} more`}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Hours */}
        <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <div className="relative grid" style={{ gridTemplateColumns: template, height: 24 * HOUR }}>
            <div className="relative">
              {Array.from({ length: 23 }, (_, h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] font-medium tabular-nums text-foreground-subtle" style={{ top: (h + 1) * HOUR }}>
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
                  className={cn("relative border-l border-border/50", isToday && "bg-accent/[0.035]", onSlot && "cursor-pointer")}
                  onClick={(e) => {
                    if (!onSlot || e.target !== e.currentTarget) return;
                    const hours = (e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR;
                    onSlot(dayStart.plus({ minutes: Math.floor(hours * 2) * 30 }));
                  }}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h} className="pointer-events-none absolute inset-x-0 h-px bg-border/55" style={{ top: h * HOUR }} />
                  ))}
                  {c.timed.map(({ item, col, cols: n, shared }, idx) => {
                    const share = shared ? split : 1;
                    const top = y(item.start);
                    const height = Math.max(18, y(item.end) - top - 1.5);
                    const roomy = height >= 40;
                    const place = {
                      top: top + 0.5,
                      height,
                      left: `calc(${(col / n) * share * 100}% + 2px)`,
                      width: `calc(${(share * 100) / n}% - 4px)`,
                      animationDelay: `${Math.min(idx, 10) * 25}ms`,
                    };
                    return (
                      <button
                        key={item.id}
                        onClick={() => onOpenEvent?.(item)}
                        title={`${item.title}\n${item.start.toFormat("h:mm a")} – ${item.end.toFormat("h:mm a")}${item.location ? `\n${item.location}` : ""}\n${item.source}`}
                        className={cn("grid-event absolute overflow-hidden rounded-[6px] px-1.5 text-left text-white", selectedId === item.id && "is-selected")}
                        style={{ ...place, background: `color-mix(in srgb, ${item.color} 92%, black)`, boxShadow: "0 0 0 1px var(--background)" }}
                      >
                        {roomy ? (
                          <>
                            <span className="block truncate pt-[3px] text-[11.5px] font-semibold leading-tight">{item.title}</span>
                            <span className="block truncate text-[10.5px] leading-tight opacity-90">
                              {timeLabel(item.start)} – {timeLabel(item.end)}
                            </span>
                            {height >= 58 && item.location && <span className="block truncate text-[10.5px] leading-tight opacity-85">{item.location}</span>}
                          </>
                        ) : (
                          <span className="block truncate text-[11px] font-semibold leading-[18px]">
                            {item.title}
                            <span className="font-normal opacity-90">, {timeLabel(item.start)}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {c.chips.map(({ item, top, h, shared }, idx) => {
                    const due = item.due!;
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={due.onOpen}
                        onKeyDown={(e) => e.key === "Enter" && due.onOpen()}
                        title={`${item.title}\nDue ${item.end.toFormat("h:mm a")} · ${item.source}`}
                        className={cn(selectedId === item.id && "is-selected", "due-chip grid-event absolute right-[3px] z-[12] flex cursor-pointer gap-1.5 overflow-hidden rounded-[8px] pl-1.5 pr-1.5", due.done ? "items-center opacity-55" : "items-start pt-[4px]")}
                        style={{ top: top * HOUR, height: h * HOUR, left: shared ? `calc(${split * 100}% + 2px)` : "3px", animationDelay: `${120 + Math.min(idx, 8) * 30}ms`, ["--tag" as string]: item.color }}
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            due.onToggle?.();
                          }}
                          aria-label={due.done ? "Mark not done" : "Mark done"}
                          className={cn("flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors", due.done ? "border-success bg-success text-white" : "mt-px bg-background hover:bg-success/20")}
                          style={due.done ? undefined : { borderColor: item.color }}
                        >
                          {due.done && <Check className="size-2" strokeWidth={4} />}
                        </button>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block font-semibold leading-[1.2] text-foreground", due.done ? "truncate text-[11px] line-through" : shared ? "line-clamp-3 text-[10.5px]" : "line-clamp-2 text-[11px]")}>{item.title}</span>
                        </span>
                        {!shared && !due.done && <span className="shrink-0 pt-px text-[10px] font-medium tabular-nums text-foreground-muted">{timeLabel(item.end)}</span>}
                      </div>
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
