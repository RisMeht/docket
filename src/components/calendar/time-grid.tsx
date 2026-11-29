"use client";
import { CALM_TRANSITION, MOTION, CALM_EASE } from "@/lib/motion";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { Check, ChevronDown } from "@/components/icons";
import type { TimelineItem } from "@/components/calendar/day-view";
import { AnimatePresence, motion } from "framer-motion";
import { blockBox, hourHeight, hourWindow, packColumns, titleLines } from "@/lib/calendar-layout";
import { cn } from "@/lib/utils";

// Non-breaking spaces, so "1 PM" never splits across two lines.
const timeLabel = (d: DateTime) => d.toFormat(d.minute ? "h:mm" : "h a").replace(" ", "\u00a0");
const dueLabel = (d: DateTime) => (d.hour === 23 && d.minute === 59 ? "11:59\u00a0PM" : d.toFormat(d.minute ? "h:mm a" : "h a").replace(" ", "\u00a0"));
const ROW = 19; // px per assignment in a stacked due block
/** The part of an event that started the day before. */
const isTail = (i: TimelineItem, dayStart: DateTime) => !!i.whole && i.whole.start < dayStart;

/** Something placed in the hours: an event, or the assignments due at one time. */
type Block = { kind: "event"; item: TimelineItem; start: number; end: number } | { kind: "due"; items: TimelineItem[]; at: DateTime; start: number; end: number };

/**
 * The classic calendar grid (Apple / Google style): days across the top,
 * hours down the side, every event a block at its real time in its
 * calendar's color. All-day events and assignments sit in lanes above the
 * hours (or, with nothing else to schedule around, assignments go into the
 * hours at their due time). Used for the week and for a single day.
 *
 * Nothing is cut off: lanes list everything and scroll on their own when
 * a day is very full, titles wrap to fit their block, overlapping events
 * share the width fairly, and late nights continue on the next day.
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
  collapsedLanes = false,
  onToggleLanes,
}: {
  days: DateTime[];
  itemsOn: (d: DateTime) => TimelineItem[];
  tz: string;
  onSlot?: (at: DateTime) => void;
  onPickDay?: (d: DateTime) => void;
  onOpenDay?: (d: DateTime) => void;
  onOpenEvent?: (item: TimelineItem) => void;
  selectedId?: string | null;
  /** The day shown in the side panel, highlighted so you can see which. */
  selectedDay?: string | null;
  /** Assignments as blocks at their due time instead of in the Due lane. */
  duesInGrid?: boolean;
  /** The Due lane folded away: each day's header still says how many are due. */
  collapsedLanes?: boolean;
  onToggleLanes?: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => DateTime.now().setZone(tz));
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now().setZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);
  const single = days.length === 1;

  // The hour rows size themselves to the space, so the school day fits
  // without scrolling on most screens.
  const [space, setSpace] = useState(0);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSpace(el.clientHeight));
    ro.observe(el);
    setSpace(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  // Each day's items sorted into lanes and hours.
  const base = useMemo(
    () =>
      days.map((date) => {
        const items = itemsOn(date);
        const dayStart = date.startOf("day");
        const hrs = (t: DateTime) => Math.max(0, Math.min(24, t.diff(dayStart, "hours").hours));
        const timedDues = items.filter((i) => i.due && !i.allDay);
        const events = items.filter((i) => !i.allDay && !i.due);
        const laneDues = items.filter((i) => i.due && (!duesInGrid || i.allDay)).sort((a, b) => a.end.toMillis() - b.end.toMillis());
        // In the hours, assignments due at the same time share one block.
        const groups = new Map<number, TimelineItem[]>();
        if (duesInGrid) for (const d of timedDues) groups.set(d.end.toMillis(), [...(groups.get(d.end.toMillis()) ?? []), d]);
        return {
          date,
          dayStart,
          hrs,
          allDay: items.filter((i) => i.allDay && !i.due),
          dues: laneDues,
          open: items.filter((i) => i.due && !i.due.done).length,
          events,
          groups: [...groups.values()],
        };
      }),
    [days, itemsOn, duesInGrid]
  );

  // Which hours to show: 7 AM to 9 PM, wider when something's earlier or later.
  const [allHours, setAllHours] = useState(false);
  const fit = useMemo(
    () =>
      hourWindow(
        base.flatMap((c) => [
          // The tail of last night's event doesn't open up the small hours;
          // it shows as a short block at the top of the day instead.
          ...c.events.filter((e) => !isTail(e, c.dayStart)).map((e) => ({ start: c.hrs(e.start), end: c.hrs(e.end) })),
          ...c.groups.map((g) => ({ start: c.hrs(g[0].end) - 0.5, end: c.hrs(g[0].end) })),
        ])
      ),
    [base]
  );
  const from = allHours ? 0 : fit.from;
  const to = allHours ? 24 : fit.to;
  const hourPx = hourHeight(space, fit.to - fit.from);

  const cols = useMemo(
    () =>
      base.map((c) => {
        const blocks: Block[] = [
          ...c.events.map((item) => ({ kind: "event" as const, item, start: c.hrs(item.start), end: Math.max(c.hrs(item.end), c.hrs(item.start) + 0.25) })),
          ...c.groups.map((items) => {
            const at = items[0].end;
            const end = c.hrs(at);
            const tall = Math.max(hourPx * 0.5, items.length * ROW + 8) / hourPx;
            return { kind: "due" as const, items, at, start: Math.max(0, end - tall), end: Math.max(end, tall) };
          }),
        ];
        const placed = packColumns(blocks);
        return { ...c, blocks: blocks.map((b, i) => ({ ...b, ...placed[i] })) };
      }),
    [base, hourPx]
  );

  const template = `3.25rem repeat(${days.length}, minmax(0, 1fr))`;
  const showsToday = days.some((d) => d.hasSame(now, "day"));
  const y = (h: number) => (Math.max(from, Math.min(to, h)) - from) * hourPx;

  // Where the hours open: today at "now" while something is still ahead,
  // otherwise at the first thing scheduled.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !space) return;
    const starts = cols.flatMap((c) => c.blocks.filter((b) => b.kind === "due" || !isTail(b.item, c.dayStart)).map((b) => b.start));
    // Last night's late event carrying on past midnight sits at the very
    // top, so open there when there's one in view.
    const tails = cols.some((c) => c.blocks.some((b) => b.kind === "event" && isTail(b.item, c.dayStart)));
    const first = tails ? from : starts.length ? Math.min(...starts) - 0.5 : 8;
    const nowH = now.hour + now.minute / 60;
    const todayCol = cols.find((c) => c.date.hasSame(now, "day"));
    const ahead = !!todayCol && todayCol.blocks.some((b) => b.end >= nowH);
    const target = showsToday && ahead ? nowH - 1.5 : first;
    el.scrollTop = Math.max(0, (target - from) * hourPx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.toISODate(), days.length, space > 0, from]);

  // A soft fade at the bottom of the lanes while there's more to scroll to.
  const [lanesMore, setLanesMore] = useState(false);
  useEffect(() => {
    const el = lanesRef.current;
    if (!el) return;
    const check = () => setLanesMore(el.scrollHeight - el.scrollTop - el.clientHeight > 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [cols, collapsedLanes]);

  const hasAllDay = cols.some((c) => c.allDay.length);
  const hasDues = !duesInGrid && cols.some((c) => c.dues.length);
  const showDueLane = hasDues && !collapsedLanes;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className={cn("flex min-h-0 flex-1 flex-col", !single && "min-w-[620px]")}>
        {/* Day headers: the date, the weekday and how much is due, so the
            balance of the week reads at a glance even with the lane folded. */}
        <div className="grid shrink-0 border-b border-border" style={{ gridTemplateColumns: template }}>
          <span className="flex items-end justify-end pb-2 pr-1.5">
            {hasDues && onToggleLanes && (
              <button
                onClick={onToggleLanes}
                aria-label={collapsedLanes ? "Show the Due lane" : "Fold the Due lane"}
                title={collapsedLanes ? "Show what's due" : "Fold what's due"}
                className="flex size-6 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
              >
                <ChevronDown className={cn("size-3.5 transition-transform duration-300", collapsedLanes && "-rotate-90")} />
              </button>
            )}
          </span>
          {cols.map((c) => {
            const d = c.date;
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
                  "relative flex min-w-0 flex-wrap items-baseline gap-x-1.5 border-l border-border px-2.5 pb-2 pt-3 text-left transition-colors first-of-type:border-l-0 enabled:hover:bg-overlay-hover",
                  weekend && "bg-overlay-hover/40"
                )}
              >
                {!single && selectedDay === d.toISODate() && (
                  <motion.span layoutId="week-sel" aria-hidden className="pointer-events-none absolute inset-x-1 bottom-0 h-[3px] rounded-full bg-accent" transition={{ ...CALM_TRANSITION }} />
                )}
                <span className={cn("flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[18px] font-semibold tabular-nums tracking-tight", isToday ? "bg-accent text-accent-foreground" : "text-foreground")}>{d.day}</span>
                <span className={cn("text-[12px] font-semibold", isToday ? "text-accent" : "text-foreground-subtle")}>{single ? d.toFormat("cccc") : d.toFormat("ccc")}</span>
                {c.open > 0 && (
                  <span
                    className="ml-auto truncate rounded-full bg-overlay-hover px-1.5 text-[11px] font-semibold tabular-nums leading-[18px] text-foreground-muted"
                    title={`${c.open} due`}
                  >
                    {c.open} due
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* The lanes: all-day events, then what's due. Every item is listed
            (no "+N more"); when a day is very full the lanes scroll on their
            own, so the hours below always keep most of the space. */}
        {(hasAllDay || showDueLane) && (
          <div
            ref={lanesRef}
            className={cn(
              "relative shrink-0 overflow-y-auto overscroll-contain border-b border-border [scrollbar-width:thin]",
              single ? "max-h-[calc((100dvh-17rem)*0.4)]" : "max-h-[calc((100dvh-17rem)*0.34)]",
              lanesMore && "[mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)]"
            )}
          >
            {(
              [
                { key: "allday", label: "All day", show: hasAllDay, pick: (c: (typeof cols)[number]) => c.allDay },
                { key: "due", label: "Due", show: showDueLane, pick: (c: (typeof cols)[number]) => c.dues },
              ] as const
            ).map((lane, n) =>
              lane.show ? (
                <div key={lane.key} className={cn("grid", n > 0 && hasAllDay && "border-t border-border")} style={{ gridTemplateColumns: template }}>
                  <span className="sticky top-0 self-start pr-2 pt-2 text-right text-[12px] font-semibold leading-tight text-foreground-subtle">{lane.label}</span>
                  {cols.map((c) => (
                    <div
                      key={c.date.toISODate()}
                      className={cn(
                        "min-w-0 gap-[3px] border-l border-border px-1 py-1.5 transition-colors duration-300",
                        single ? "grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]" : "flex flex-col",
                        c.date.weekday >= 6 && "bg-overlay-hover/40",
                        !single && selectedDay === c.date.toISODate() && "bg-accent/[0.06]"
                      )}
                    >
                      <AnimatePresence initial={false} mode="popLayout">
                        {lane.pick(c).map((i) => (
                          <motion.div
                            key={i.id}
                            layout="position"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                            className="min-w-0"
                          >
                            <LaneChip item={i} onOpenEvent={onOpenEvent} selected={selectedId === i.id} roomy={single} />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              ) : null
            )}
          </div>
        )}

        {/* Hours */}
        <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          {!allHours && from > 0 && (
            <HoursToggle onClick={() => setAllHours(true)} template={template}>
              Show 12 AM to {DateTime.fromObject({ hour: from }).toFormat("h a")}
            </HoursToggle>
          )}
          {allHours && (fit.from > 0 || fit.to < 24) && (
            <HoursToggle onClick={() => setAllHours(false)} template={template}>
              Fit to the day
            </HoursToggle>
          )}
          <div className="relative grid" style={{ gridTemplateColumns: template, height: (to - from) * hourPx }}>
            <div className="relative">
              {Array.from({ length: to - from - 1 }, (_, n) => {
                const h = from + n + 1;
                return (
                  <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] font-medium tabular-nums text-foreground-subtle" style={{ top: (n + 1) * hourPx }}>
                    {DateTime.fromObject({ hour: h % 24 }).toFormat("h a")}
                  </span>
                );
              })}
            </div>
            {cols.map((c) => {
              const isToday = c.date.hasSame(now, "day");
              return (
                <div
                  key={c.date.toISODate()}
                  className={cn(
                    "relative border-l border-border transition-colors duration-300",
                    c.date.weekday >= 6 && "bg-overlay-hover/40",
                    !single && selectedDay === c.date.toISODate() && "bg-accent/[0.06]",
                    onSlot && "cursor-pointer"
                  )}
                  onClick={(e) => {
                    if (!onSlot || e.target !== e.currentTarget) return;
                    const hours = from + (e.clientY - e.currentTarget.getBoundingClientRect().top) / hourPx;
                    onSlot(c.dayStart.plus({ minutes: Math.floor(hours * 2) * 30 }));
                  }}
                >
                  {Array.from({ length: to - from }, (_, n) => (
                    <span key={n} className="pointer-events-none absolute inset-x-0 h-px bg-border/70" style={{ top: n * hourPx }} />
                  ))}
                  {c.blocks.map((b, idx) => {
                    const top = y(b.start);
                    const height = Math.max(20, y(b.end) - top - 2);
                    const box = blockBox(b, !single);
                    const style = {
                      top: top + 1,
                      height,
                      left: `calc(${box.left * 100}% + 2px)`,
                      width: `calc(${box.width * 100}% - 4px)`,
                      animationDelay: `${Math.min(idx, 3) * 15}ms`,
                      zIndex: 1 + b.col,
                    };
                    const stacked = !single && b.later;
                    if (b.kind === "due") return <DueBlock key={`due-${b.at.toMillis()}`} items={b.items} at={b.at} style={style} height={height} selectedId={selectedId} />;
                    return <EventBlock key={b.item.id} item={b.item} style={style} height={height} narrow={!single && box.width < 0.5} stacked={stacked} selected={selectedId === b.item.id} onOpen={onOpenEvent} tail={isTail(b.item, c.dayStart)} />;
                  })}
                  {isToday && now.hour + now.minute / 60 >= from && now.hour + now.minute / 60 <= to && (
                    <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: y(now.hour + now.minute / 60) }}>
                      <span className="now-dot -ml-[5px] size-2.5 rounded-full bg-danger" />
                      <span className="h-[2px] flex-1 bg-danger" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!allHours && to < 24 && (
            <HoursToggle onClick={() => setAllHours(true)} template={template}>
              Show until midnight
            </HoursToggle>
          )}
        </div>
      </div>
    </div>
  );
}

function HoursToggle({ children, onClick, template }: { children: React.ReactNode; onClick: () => void; template: string }) {
  return (
    <div className="grid border-b border-border/70" style={{ gridTemplateColumns: template }}>
      <span />
      <button onClick={onClick} className="col-span-full col-start-2 py-1 text-left text-[11px] font-semibold text-foreground-subtle transition-colors hover:text-accent">
        <span className="px-2.5">{children}</span>
      </button>
    </div>
  );
}

/** An event in the hours. The title wraps to as many lines as the block
 * has room for; the time and place show when there's space. */
function EventBlock({ item, style, height, narrow, stacked, selected, onOpen, tail }: { item: TimelineItem; style: React.CSSProperties; height: number; narrow: boolean; stacked?: boolean; selected: boolean; onOpen?: (i: TimelineItem) => void; tail?: boolean }) {
  const lines = titleLines(height);
  // Short blocks run the time on after the title and wrap as one text, so
  // "AP Chemistry 8:30" uses both lines instead of cutting to "AP...".
  const short = height < 46;
  const titleRows = Math.max(1, lines - 1 - (item.location && lines >= 5 ? 1 : 0));
  const clamp = (n: number): React.CSSProperties => ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: n, overflow: "hidden" });
  return (
    <button
      onClick={() => onOpen?.(item)}
      title={`${item.title}\n${(item.whole?.start ?? item.start).toFormat("h:mm a")} – ${(item.whole?.end ?? item.end).toFormat("h:mm a")}${item.location ? `\n${item.location}` : ""}\n${item.source}`}
      className={cn("cal-event grid-event absolute overflow-hidden rounded-[7px] text-left", narrow ? "py-[2px] pl-2 pr-1" : "py-[3px] pl-2.5 pr-1.5", stacked && "is-stacked", selected && "is-selected")}
      style={{ ...style, ["--tag" as string]: item.color }}
    >
      {short ? (
        <span className={cn("block break-normal font-semibold leading-[14px]", narrow ? "text-[11px]" : "text-[12px]")} style={clamp(lines)}>
          {item.title}
          <span className="font-normal opacity-75"> {tail ? `until ${timeLabel(item.end)}` : timeLabel(item.start)}</span>
        </span>
      ) : (
        <>
          <span className={cn("block break-normal font-semibold leading-[14px]", narrow ? "text-[11px]" : "text-[12px]")} style={clamp(titleRows)}>
            {item.title}
          </span>
          <span className="block truncate text-[11px] leading-[14px] opacity-75">{tail ? `Until ${timeLabel(item.end)}` : `${timeLabel(item.start)} – ${timeLabel(item.end)}`}</span>
          {item.location && lines >= 5 && <span className="block truncate text-[11px] leading-[14px] opacity-70">{item.location}</span>}
        </>
      )}
    </button>
  );
}

/** The assignments due at one time, as one block in the hours: a row each,
 * so ten things due at 11:59 PM are a list, not ten slivers. */
function DueBlock({ items, at, style, height, selectedId }: { items: TimelineItem[]; at: DateTime; style: React.CSSProperties; height: number; selectedId?: string | null }) {
  const one = items.length === 1 ? items[0] : null;
  return (
    <div
      title={items.map((i) => `${i.title} · ${i.source}`).join("\n") + `\nDue ${dueLabel(at)}`}
      className={cn(
        "cal-event grid-event due-block absolute flex flex-col overflow-hidden rounded-[7px] py-[3px] pl-1.5 pr-1 text-left",
        items.some((i) => i.id === selectedId) && "is-selected",
        items.every((i) => i.due?.done) && "opacity-55"
      )}
      style={{ ...style, ["--tag" as string]: one ? one.color : "var(--accent)" }}
    >
      {items.map((i) => (
        <DueRow key={i.id} item={i} />
      ))}
      {(one ? height >= 40 : height >= items.length * ROW + 20) && <span className="truncate pl-[19px] text-[11px] leading-tight opacity-75">Due {dueLabel(at)}</span>}
    </div>
  );
}

function DueRow({ item }: { item: TimelineItem }) {
  const due = item.due!;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={due.onOpen}
      onKeyDown={(e) => e.key === "Enter" && due.onOpen()}
      className={cn("flex min-w-0 shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] px-0.5 transition-opacity duration-300 hover:bg-[color-mix(in_srgb,var(--tag)_12%,transparent)]", due.done && "opacity-55")}
      style={{ height: ROW, ["--tag" as string]: item.color }}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          due.onToggle?.();
        }}
        aria-label={due.done ? "Mark not done" : "Mark done"}
        className={cn("flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-300 active:scale-75", due.done ? "border-success bg-success text-white" : "hover:bg-success/20")}
        style={due.done ? undefined : { borderColor: item.color }}
      >
        {due.done && <Check className="size-2" strokeWidth={4} />}
      </button>
      <span className={cn("min-w-0 truncate text-[12px] font-semibold leading-tight", due.done && "line-through")}>{item.title}</span>
    </div>
  );
}

/** One item in a lane: a check for assignments, a color bar for all-day
 * events. Titles wrap to two lines instead of being cut off; the full name
 * is on hover and in the details. */
function LaneChip({ item, onOpenEvent, selected, roomy }: { item: TimelineItem; onOpenEvent?: (item: TimelineItem) => void; selected?: boolean; roomy?: boolean }) {
  const due = item.due;
  if (!due) {
    return (
      <button
        onClick={() => onOpenEvent?.(item)}
        title={`${item.title} · ${item.source}`}
        className={cn("lane-chip grid-event flex w-full min-w-0 items-center gap-1.5 rounded-[6px] px-1.5 py-[3px] text-left", selected && "is-selected")}
        style={{ ["--tag" as string]: item.color }}
      >
        <span className="line-clamp-2 break-normal text-[12px] font-semibold leading-[15px]">{item.title}</span>
      </button>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={due.onOpen}
      onKeyDown={(e) => e.key === "Enter" && due.onOpen()}
      title={`${item.title} · due ${dueLabel(item.end)} · ${item.source}`}
      className={cn(
        "group flex min-w-0 cursor-pointer items-start gap-1.5 rounded-[6px] px-1 py-[3px] transition-[opacity,background-color] duration-300 hover:bg-overlay-hover",
        selected && "bg-accent-soft",
        due.done && "opacity-50"
      )}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          due.onToggle?.();
        }}
        aria-label={due.done ? "Mark not done" : "Mark done"}
        className={cn("mt-[1px] flex size-[13px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-300 active:scale-75", due.done ? "border-success bg-success text-white" : "hover:bg-success/20")}
        style={due.done ? undefined : { borderColor: item.color }}
      >
        {due.done && <Check className="size-2" strokeWidth={4} />}
      </button>
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-2 break-normal text-[12px] font-medium leading-[15px] text-foreground decoration-foreground-subtle", due.done && "line-through")}>
          {item.title}
        </span>
        {/* The due time shows when it isn't the usual 11:59 PM, so an 8 AM quiz stands out. */}
        {(roomy || !(item.end.hour === 23 && item.end.minute === 59)) && (
          <span className="block truncate text-[11px] font-medium tabular-nums leading-[14px] text-foreground-muted">
            {dueLabel(item.end)}
            {roomy && ` · ${item.source}`}
          </span>
        )}
      </span>
    </div>
  );
}
