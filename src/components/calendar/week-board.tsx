"use client";

import type { DateTime } from "luxon";
import { Check, Plus } from "@/components/icons";
import type { TimelineItem } from "@/components/calendar/day-view";
import { cn } from "@/lib/utils";

/**
 * The week as seven columns of what's due, for students with no calendar
 * connected. Deadlines are dates, not meetings, so they read as a list per
 * day (full names, the due time, a check) instead of as blocks squeezed into
 * an hour grid that's otherwise empty. Events made in Docket still show, in
 * time order, with their start time.
 */
export function WeekBoard({
  days,
  today,
  itemsOn,
  onPickDay,
  onOpenEvent,
  onAdd,
  selectedId,
}: {
  days: DateTime[];
  today: DateTime;
  itemsOn: (d: DateTime) => TimelineItem[];
  onPickDay?: (d: DateTime) => void;
  onOpenEvent?: (item: TimelineItem) => void;
  onAdd?: (at: DateTime) => void;
  selectedId?: string | null;
}) {
  // One day (the Day view): the strip above already names the day, so no
  // header, and the cards get the room to read at full size.
  const single = days.length === 1;
  return (
    // Seven columns when there's room; on a phone, the days stack.
    <div className="@container/board flex min-h-0 flex-1 flex-col overflow-y-auto">
    <div className={cn("grid min-h-full grid-cols-1", days.length > 1 && "divide-y divide-[var(--hairline)] @[44rem]/board:grid-cols-7 @[44rem]/board:divide-x @[44rem]/board:divide-y-0")}>
      {days.map((d) => {
        const isToday = d.hasSame(today, "day");
        const past = d < today.startOf("day");
        const items = [...itemsOn(d)].sort((a, b) => Number(b.allDay) - Number(a.allDay) || (a.due ? a.end : a.start).toMillis() - (b.due ? b.end : b.start).toMillis());
        return (
          <section key={d.toISODate()} data-plan-day={d.toISODate()} className={cn("group/day flex min-w-0 flex-col", single ? "min-h-full" : "@[44rem]/board:min-h-full", past && "opacity-70")}>
            {/* Stacked on a phone, each day is as tall as its work: a min-height
                of 100% there squeezed all seven into one screen and busy days
                spilled over the next ones. */}
            {!single && <button type="button" onClick={() => onPickDay?.(d)} className="flex items-baseline gap-1.5 px-3 pb-2 pt-3.5 text-left">
              <span className={cn("text-[12px] font-semibold", isToday ? "text-accent" : "text-foreground-muted")}>{d.toFormat("ccc")}</span>
              <span className={cn("flex size-7 items-center justify-center rounded-full text-[15px] font-semibold tabular-nums", isToday ? "bg-accent text-accent-foreground" : "text-foreground")}>{d.toFormat("d")}</span>
            </button>}
            {items.length === 0 && single && <p className="px-4 py-8 text-[15px] text-foreground-muted">Nothing due this day.</p>}
            <ul className={cn("flex flex-col gap-1 px-1.5 pb-2", single && "gap-0.5 px-2 pt-2")}>
              {items.map((item) => (
                <li key={item.id}>
                  <BoardCard item={item} roomy={single} selected={selectedId === item.id} onOpenEvent={onOpenEvent} />
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onAdd?.(d.set({ hour: 16, minute: 0 }))}
              aria-label={`Add an event on ${d.toFormat("cccc, LLLL d")}`}
              className="mx-1.5 mb-2 mt-auto flex h-8 items-center justify-center gap-1 rounded-[10px] text-[12px] font-medium text-foreground-subtle opacity-0 transition-opacity hover:bg-overlay-hover hover:text-foreground focus-visible:opacity-100 group-hover/day:opacity-100 [@media(hover:none)]:hidden"
            >
              <Plus className="size-3.5" /> Add
            </button>
          </section>
        );
      })}
    </div>
    </div>
  );
}

function BoardCard({ item, selected, roomy, onOpenEvent }: { item: TimelineItem; selected?: boolean; roomy?: boolean; onOpenEvent?: (item: TimelineItem) => void }) {
  const due = item.due;
  if (!due) {
    return (
      <button
        type="button"
        onClick={() => onOpenEvent?.(item)}
        className={cn("lane-chip grid-event flex w-full min-w-0 flex-col rounded-[8px] px-2 py-1.5 text-left", roomy && "rounded-[12px] px-3 py-2.5 [&>span:first-child]:text-[15px]", selected && "is-selected")}
        style={{ ["--tag" as string]: item.color }}
      >
        <span className="line-clamp-2 break-words text-[12px] font-semibold leading-snug">{item.title}</span>
        {!item.allDay && <span className="text-[11px] tabular-nums opacity-80">{item.start.toFormat("h:mm a")}</span>}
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
      className={cn("flex cursor-pointer items-start gap-2 rounded-[8px] px-1.5 py-1.5 transition-[opacity,background-color] duration-300 hover:bg-overlay-hover", roomy && "gap-3 rounded-[var(--r-md)] px-3 py-2.5", due.done && "opacity-50")}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          due.onToggle?.();
        }}
        aria-label={due.done ? "Mark not done" : "Mark done"}
        className={cn(roomy ? "mt-[3px] size-[18px]" : "mt-[2px] size-[15px]", "flex shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform,scale] duration-300 active:scale-90", due.done ? "border-success bg-success text-white" : "hover:bg-success/20")}
        style={due.done ? undefined : { borderColor: item.color }}
      >
        {due.done && <Check className="size-2.5" strokeWidth={4} />}
      </button>
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-4 break-words font-medium leading-snug text-foreground", roomy ? "text-[16px]" : "text-[13px]", due.done && "line-through decoration-foreground-subtle")}>{item.title}</span>
        <span className={cn("mt-0.5 flex min-w-0 items-center gap-1 text-foreground-subtle", roomy ? "text-[13px]" : "text-[11px]")}>
          <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
          {!item.allDay && <span className="shrink-0 tabular-nums">{item.end.toFormat("h:mm a")}</span>}
          {roomy && <span className="min-w-0 truncate">· {item.source}</span>}
        </span>
      </span>
    </div>
  );
}
