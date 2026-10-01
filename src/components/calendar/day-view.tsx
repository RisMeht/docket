"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { MapPin, ClipboardCheck } from "lucide-react";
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
  href?: string | null;
  /** Assignments: drawn as a "due" chip ending at the due time. */
  due?: { done: boolean; onOpen: () => void };
}

const HOUR = 60; // px per hour

/** Lay overlapping items side by side, like any good calendar. */
function layout(items: TimelineItem[]) {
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

export function DayView({ day, items, tz }: { day: DateTime; items: TimelineItem[]; tz: string }) {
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
              <span className="-mt-[7px] w-12 shrink-0 pr-2 text-right text-[10.5px] font-medium tabular-nums text-foreground-subtle">
                {h === 0 ? "" : dayStart.set({ hour: h }).toFormat("h a")}
              </span>
              <span className="mt-0 h-px flex-1 bg-border/70" />
            </div>
          ))}

          {/* Events and due chips */}
          <div className="absolute inset-y-0 left-14 right-1">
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
                      "day-item absolute flex items-center gap-1.5 overflow-hidden rounded-[9px] border border-dashed px-2 text-left text-[12px] font-semibold transition-[filter,transform] hover:brightness-105 active:scale-[0.98]",
                      item.due.done && "opacity-60"
                    )}
                    style={{ ...style, borderColor: item.color, color: "var(--foreground)", background: `color-mix(in srgb, ${item.color} 12%, var(--background))` }}
                  >
                    <ClipboardCheck className="size-3.5 shrink-0" style={{ color: item.color }} />
                    <span className={cn("min-w-0 truncate", item.due.done && "line-through")}>{item.title}</span>
                    <span className="ml-auto shrink-0 text-[10.5px] font-medium text-foreground-subtle">Due {item.end.toFormat(item.end.minute ? "h:mm a" : "h a")}</span>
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
                  <span className={cn("truncate text-[12.5px] font-semibold text-foreground", short && "text-[11.5px]")}>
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
                  {height > 70 && <span className="mt-auto truncate text-[10.5px] text-foreground-subtle">{item.source}</span>}
                </a>
              );
            })}
          </div>

          {/* Now */}
          {isToday && (
            <div className="pointer-events-none absolute left-12 right-0 z-10 flex items-center" style={{ top: y(now) }}>
              <span className="now-dot -ml-1.5 size-3 rounded-full bg-danger shadow-[0_0_0_3px_color-mix(in_srgb,var(--danger)_25%,transparent)]" />
              <span className="h-[2px] flex-1 bg-danger" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
