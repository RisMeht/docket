"use client";

import { useEffect, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { CalendarPlus, ChevronDown, Clock } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAssignmentActions } from "@/lib/hooks";
import { useWorkItems } from "@/lib/use-work-items";
import { formatMinutes } from "@/lib/plan";
import type { WorkItem } from "@/lib/planner";
import { cn } from "@/lib/utils";

const DRAG = "application/x-docket-work";
/** Drag data for work that can be dropped on a day: "assignment:<id>" or "task:<id>". */
export const PLAN_DRAG = DRAG;

/** Put one item on a day (or take it off with null). */
export function usePlanItem() {
  const { update } = useAssignmentActions();
  return async (item: Pick<WorkItem, "kind" | "id">, day: string | null) => {
    if (item.kind === "assignment") {
      await update(item.id, { plannedFor: day });
    } else {
      const res = await fetch("/api/plan", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "task", id: item.id, plannedFor: day }) });
      if (!res.ok) throw new Error("Couldn't plan that");
    }
    await globalMutate("/api/plan");
  };
}

/**
 * Drop handling for planning: drop work dragged from anywhere (the tray,
 * the Calendar's due list) on any [data-plan-day] element to plan it for
 * that day. Mount once per page.
 */
export function usePlanDrop() {
  const { items, today } = useWorkItems();
  const plan = usePlanItem();
  const byKey = useMemo(() => new Map(items.map((i) => [`${i.kind}:${i.id}`, i])), [items]);
  async function place(item: WorkItem, day: string) {
    try {
      await plan(item, day);
      const label = day === today ? "today" : DateTime.fromISO(day).toFormat("cccc");
      toast.success(`Planned for ${label}`, { description: item.title });
    } catch {
      toast.error("Couldn't plan that. Try again.");
    }
  }

  // One set of listeners for every drop target on the page.
  useEffect(() => {
    let over: HTMLElement | null = null;
    const target = (e: DragEvent) => (e.target instanceof Element ? (e.target.closest("[data-plan-day]") as HTMLElement | null) : null);
    const mark = (el: HTMLElement | null) => {
      if (over === el) return;
      over?.removeAttribute("data-plan-over");
      over = el;
      over?.setAttribute("data-plan-over", "");
    };
    const onOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes(DRAG)) return;
      const el = target(e);
      mark(el);
      if (el) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }
    };
    const onDrop = (e: DragEvent) => {
      const key = e.dataTransfer?.getData(DRAG);
      const el = target(e);
      mark(null);
      if (!key || !el) return;
      e.preventDefault();
      const item = byKey.get(key);
      const day = el.dataset.planDay;
      if (item && day) void place(item, day);
    };
    const onEnd = () => mark(null);
    document.addEventListener("dragover", onOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragend", onEnd);
    return () => {
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragend", onEnd);
      mark(null);
    };
  });

  return place;
}

/**
 * "To plan": upcoming work that isn't on a day yet, as chips. Drag one
 * onto any day in the calendar (week, month, the mini month) to plan it,
 * like Sunsama or Notion Calendar; on a phone, tap it and pick the day.
 * Drop targets are any element with data-plan-day="yyyy-mm-dd".
 */
export function PlanTray() {
  const { items, today } = useWorkItems();
  const place = usePlanDrop();
  const [open, setOpen] = useState(true);
  const horizon = DateTime.fromISO(today).plus({ days: 14 }).toISODate()!;
  const todo = useMemo(
    () => items.filter((i) => !i.planned && i.due && i.due >= today && i.due <= horizon).sort((a, b) => (a.due ?? "").localeCompare(b.due ?? "")),
    [items, today, horizon],
  );

  if (!todo.length) return null;
  const days = Array.from({ length: 7 }, (_, k) => DateTime.fromISO(today).plus({ days: k }));
  return (
    <section className="glass mt-4 overflow-hidden rounded-[var(--radius-lg)]">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="hover-surface flex w-full items-center gap-2.5 px-4 py-3 text-left">
        <CalendarPlus className="size-[18px] shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="text-[15px] font-semibold text-foreground">To plan</span>
          <span className="ml-2 text-[13px] text-foreground-muted">{todo.length} due in the next two weeks. Drag one onto a day.</span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="flex gap-2 overflow-x-auto px-3 pb-3 [scrollbar-width:thin]">
          {todo.map((i) => (
            <li key={`${i.kind}:${i.id}`} className="shrink-0">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG, `${i.kind}:${i.id}`);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="plan-chip flex max-w-[240px] cursor-grab items-center gap-2 rounded-[14px] bg-overlay-hover px-3 py-2 text-left active:cursor-grabbing"
                    title="Drag onto a day, or tap to pick one"
                  >
                    <span aria-hidden className="h-7 w-1 shrink-0 rounded-full" style={{ background: i.color ?? "var(--accent)" }} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-foreground">{i.title}</span>
                      <span className="flex items-center gap-1.5 text-[11px] text-foreground-muted">
                        {i.course && <span className="truncate">{i.course}</span>}
                        <span>Due {DateTime.fromISO(i.due!).toFormat("ccc")}</span>
                        <span className="flex items-center gap-0.5"><Clock className="size-3" />{formatMinutes(i.minutes)}</span>
                      </span>
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[200px]">
                  <DropdownMenuLabel>Work on it…</DropdownMenuLabel>
                  {days.filter((d) => d.toISODate()! <= i.due!).map((d) => (
                    <DropdownMenuItem key={d.toISODate()} onSelect={() => void place(i, d.toISODate()!)}>
                      {d.toISODate() === today ? "Today" : d.toISODate() === DateTime.fromISO(today).plus({ days: 1 }).toISODate() ? "Tomorrow" : d.toFormat("cccc, LLL d")}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Planned work as all-day calendar entries ("Work on: …"), by day. */
export function usePlannedEntries() {
  const { items } = useWorkItems();
  return useMemo(() => {
    const by = new Map<string, WorkItem[]>();
    for (const i of items) if (i.planned && i.planned !== i.due) by.set(i.planned, [...(by.get(i.planned) ?? []), i]);
    return by;
  }, [items]);
}
