"use client";
import { friendlyCourseName } from "@/lib/course-name";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useMemo } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { MapPin, Check, ExternalLink } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { useIcsEvents } from "@/lib/ics-events";
import { useCanvasEvents, useCourses, useDocketEvents, useIcsCalendars, useLists, useMe, useTasks } from "@/lib/hooks";
import { openTask } from "@/lib/open-item";
import { eventColorKey, matchCourse, useEventColors } from "@/lib/event-colors";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";
import type { TimelineItem } from "@/components/calendar/day-view";
import { cn } from "@/lib/utils";
import { titleKey } from "@/lib/hidden-events";
import { useHiddenEvents } from "@/components/calendar/hidden-events";
import { PLAN_DRAG } from "@/components/calendar/plan-tray";
import { isAssignmentCopy, matchKey, splitByDay } from "@/lib/calendar-layout";
import { allDayDate, allDayDays, allDayEnd, instant } from "@/lib/calendar-dates";

interface GoogleEvent {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  location?: string | null;
  calendar?: string;
  color?: string | null;
  description?: string | null;
}

/**
 * Everything on the calendar, from every source — Google calendars, linked
 * calendar feeds, Canvas events, assignments and your own tasks with a due
 * date — bucketed by day once, so
 * every view (week, month, day) shows exactly the same things.
 */
export function useCalendarItems({
  tz,
  assignments,
  onOpenAssignment,
  onToggleAssignment,
  onEditEvent,
}: {
  tz: string;
  assignments: AssignmentDTO[];
  onOpenAssignment: (id: string) => void;
  onToggleAssignment: (id: string, next: boolean) => void;
  onEditEvent?: (id: string) => void;
}) {
  const { data: me } = useMe();
  const { data: google } = useSWR<{ events: GoogleEvent[] }>(me?.googleCalendarConnection ? "/api/google-calendar/events" : null, fetcher, {
    refreshInterval: 15 * 60_000,
  });
  const { connections } = useIcsCalendars();
  const { data: ics } = useIcsEvents(connections.length > 0);
  const { events: canvas } = useCanvasEvents();
  const { events: mine } = useDocketEvents();
  const { courses } = useCourses();
  const custom = useEventColors();
  const { hidden } = useHiddenEvents();
  const { tasks, mutate: mutateTasks } = useTasks();
  const { lists } = useLists();

  // Ticking a task off here, the same way Today does (shown at once, undone if it fails).
  const toggleTask = useCallback(async (id: string, completed: boolean) => {
    const apply = (current: { tasks: TaskDTO[] } | undefined) => ({ tasks: (current?.tasks ?? []).map((t) => (t.id === id ? { ...t, completed, ...(completed ? { priority: null, starred: false } : {}) } : t)) });
    await mutateTasks(
      async (current) => {
        const res = await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed }) });
        if (!res.ok) throw new Error("Couldn't update that task");
        return apply(current);
      },
      { optimisticData: apply, rollbackOnError: true, revalidate: true }
    ).catch(() => {});
  }, [mutateTasks]);

  return useMemo(() => {
    // Events the student removed from their Docket calendar.
    const gone = new Set(hidden.map((h) => h.key));
    const ext = (key: string, source: string, title: string) => {
      const external = { key, titleKey: titleKey(source, title) };
      return gone.has(external.key) || gone.has(external.titleKey) ? null : external;
    };
    const active = courses.filter((c) => c.isActive && !c.archived);
    // An event's color: the student's pick, else its class's color (matched
    // by name), else its calendar's color.
    const paint = (title: string, calendarColor: string, courseColor?: string | null) => {
      const key = eventColorKey(title);
      return { colorKey: key, baseColor: calendarColor, color: custom[key] ?? courseColor ?? matchCourse(title, active)?.color ?? calendarColor };
    };
    const map = new Map<string, TimelineItem[]>();
    const add = (key: string | null, item: TimelineItem) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    };
    const span = (start: DateTime, end: DateTime | null) => (end && end > start ? end : start.plus({ hours: 1 }));
    // All-day events are dates (end exclusive) and may cover several days.
    // All-day events are dates (end exclusive) and may cover several days.
    // Each source sends them differently; see lib/calendar-dates.
    const addAllDay = (startValue: string, endValue: string | null, make: (d: DateTime) => TimelineItem) => {
      const days = allDayDays(allDayDate(startValue, tz), endValue ? allDayEnd(endValue, tz) : null);
      const first = DateTime.fromISO(days[0], { zone: tz });
      const last = DateTime.fromISO(days[days.length - 1], { zone: tz });
      const whole = days.length > 1 ? { start: first, end: last.endOf("day") } : undefined;
      for (const key of days) add(key, { ...make(DateTime.fromISO(key, { zone: tz })), whole });
    };
    // Timed events go on every day they cover, so a late night past 12
    // isn't cut off at the bottom of the first day.
    const addTimed = (id: string, base: Omit<TimelineItem, "id" | "start" | "end" | "allDay">, st: DateTime, en: DateTime) => {
      const parts = splitByDay(st, en);
      parts.forEach((p, n) =>
        add(p.day, { ...base, id: parts.length > 1 && n > 0 ? `${id}@${p.day}` : id, start: p.start, end: p.end, allDay: false, whole: parts.length > 1 ? { start: st, end: en } : undefined })
      );
    };
    // Assignments already on the calendar, by day and title. A linked Canvas
    // calendar feed repeats every assignment as an event; those copies are
    // dropped so each one shows once, as the assignment you can tick off.
    const dueKeys = new Set<string>();
    for (const a of assignments) {
      if (!a.dueAt) continue;
      dueKeys.add(`${DateTime.fromISO(a.dueAt).setZone(tz).toISODate()}|${matchKey(a.name)}`);
    }
    const copy = (title: string, start: string, allDay: boolean) => isAssignmentCopy(title, allDay ? allDayDate(start, tz) : instant(start, tz).toISODate()!, dueKeys);

    for (const e of google?.events ?? []) {
      if (!e.start) continue;
      const external = ext(`g:${e.id}`, e.calendar ?? "Google Calendar", e.title);
      if (!external || copy(e.title, e.start, e.allDay)) continue;
      const base = { title: e.title, ...paint(e.title, e.color ?? "var(--accent)"), source: e.calendar ?? "Google Calendar", location: e.location, description: e.description, href: e.htmlLink, external, kind: "event" as const };
      if (e.allDay) addAllDay(e.start, e.end, (d) => ({ ...base, id: `g-${e.id}-${d.toISODate()}`, start: d, end: d.endOf("day"), allDay: true }));
      else {
        const st = instant(e.start, tz);
        addTimed(`g-${e.id}`, base, st, span(st, e.end ? instant(e.end, tz) : null));
      }
    }
    for (const e of ics?.events ?? []) {
      const external = ext(`i:${e.id}`, e.calendarLabel, e.title);
      if (!external || copy(e.title, e.start, e.allDay)) continue;
      const base = { title: e.title, ...paint(e.title, e.color ?? "#8b5cf6"), source: e.calendarLabel, location: e.location, description: e.description, href: null, external, kind: "event" as const };
      if (e.allDay) addAllDay(e.start, e.end, (d) => ({ ...base, id: `i-${e.id}-${d.toISODate()}`, start: d, end: d.endOf("day"), allDay: true }));
      else {
        const st = instant(e.start, tz);
        addTimed(`i-${e.id}`, base, st, span(st, e.end ? instant(e.end, tz) : null));
      }
    }
    for (const e of canvas) {
      if (!e.startAt) continue;
      const source = e.course?.courseCode ?? e.contextName ?? "Canvas";
      const external = ext(`c:${e.id}`, source, e.title);
      if (!external) continue;
      const base = { title: e.title, ...paint(e.title, "var(--accent)", e.course?.color), source, location: e.location, description: e.description, href: e.htmlUrl, external, kind: "canvas" as const };
      if (e.allDay) addAllDay(e.startAt, e.endAt, (d) => ({ ...base, id: `c-${e.id}-${d.toISODate()}`, start: d, end: d.endOf("day"), allDay: true }));
      else {
        const st = instant(e.startAt, tz);
        addTimed(`c-${e.id}`, base, st, span(st, e.endAt ? instant(e.endAt, tz) : null));
      }
    }
    for (const e of mine) {
      const color = e.color ?? "#3b82f6";
      const base = { title: e.title, color, baseColor: color, source: "Docket", location: e.location, description: e.notes, href: null, docket: { id: e.id, onEdit: () => onEditEvent?.(e.id) }, kind: "docket" as const };
      if (e.allDay) addAllDay(e.startAt, e.endAt, (d) => ({ ...base, id: `d-${e.id}-${d.toISODate()}`, start: d, end: d.endOf("day"), allDay: true }));
      else {
        const st = instant(e.startAt, tz);
        addTimed(`d-${e.id}`, base, st, span(st, instant(e.endAt, tz)));
      }
    }
    for (const a of assignments) {
      if (!a.dueAt) continue;
      const due = DateTime.fromISO(a.dueAt).setZone(tz);
      const done = a.status === "completed" || a.status === "excused";
      add(due.toISODate(), {
        id: `a-${a.id}`,
        title: a.name,
        start: due.minus({ minutes: 30 }),
        end: due,
        allDay: false,
        color: !done && (a.status === "missing" || a.status === "overdue") ? "var(--danger)" : a.course.color,
        source: friendlyCourseName(a.course.courseCode, a.course.name),
        description: a.description,
        kind: "assignment",
        due: { done, onOpen: () => onOpenAssignment(a.id), onToggle: () => onToggleAssignment(a.id, !done) },
      });
    }
    // Your tasks with a due date: tick to finish, tap to open, like assignments.
    for (const t of tasks) {
      if (!t.dueAt) continue;
      const due = DateTime.fromISO(t.dueAt).setZone(tz);
      const list = t.listId ? lists.find((l) => l.id === t.listId) : undefined;
      const course = t.courseId ? courses.find((c) => c.id === t.courseId) : undefined;
      const overdue = !t.completed && due < DateTime.now();
      add(due.toISODate(), {
        id: `t-${t.id}`,
        title: t.title,
        start: due.minus({ minutes: 30 }),
        end: due,
        allDay: false,
        color: overdue ? "var(--danger)" : (course?.color ?? list?.color ?? "var(--accent)"),
        source: list?.name ?? (course ? (course.courseCode ?? course.name) : "Task"),
        description: t.description,
        kind: "task",
        due: { done: t.completed, onOpen: () => openTask(t.id), onToggle: () => void toggleTask(t.id, !t.completed) },
      });
    }
    // All-day first, then by time (assignments sit at their due time).
    const at = (i: TimelineItem) => (i.allDay ? -1 : (i.due ? i.end : i.start).toMillis());
    for (const list of map.values()) list.sort((x, y) => at(x) - at(y));
    return map;
  }, [google, ics, canvas, mine, assignments, tasks, lists, toggleTask, tz, onOpenAssignment, onToggleAssignment, onEditEvent, courses, custom, hidden]);
}

/** "assignment:<id>" / "task:<id>" for planning, from a calendar item's id. */
function planKey(i: TimelineItem): string | null {
  const m = /^([at])-(.+)$/.exec(i.id);
  return m ? `${m[1] === "a" ? "assignment" : "task"}:${m[2]}` : null;
}

const timeLabel = (d: DateTime) => (d.hour === 23 && d.minute === 59 ? "11:59 PM" : d.toFormat(d.minute ? "h:mm a" : "h a"));

/** One day's list: events (with time, calendar, place) and assignments
 * (tick to finish, tap to open), in time order. */
export function AgendaList({
  items,
  compact = false,
  onOpenEvent,
  draggable = false,
}: {
  items: TimelineItem[];
  compact?: boolean;
  onOpenEvent?: (item: TimelineItem) => void;
  /** Work can be dragged onto a day to plan it (see plan-tray). */
  draggable?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <AnimatePresence initial={false}>
      {items.map((i) => (
        // Rows glide when ticking one done moves it to the bottom.
        <motion.div key={i.id} layout="position" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}>
        {i.due ? (
          <div
            key={i.id}
            role="button"
            tabIndex={0}
            draggable={draggable && !i.due.done && !!planKey(i)}
            onDragStart={(e) => {
              const key = planKey(i);
              if (!key) return;
              e.dataTransfer.setData(PLAN_DRAG, key);
              e.dataTransfer.effectAllowed = "move";
            }}
            title={draggable && !i.due.done ? "Drag onto a day to plan when you'll do it" : undefined}
            onClick={i.due.onOpen}
            onKeyDown={(e) => e.key === "Enter" && i.due!.onOpen()}
            className={cn(
              "agenda-row group flex cursor-pointer items-start gap-2 rounded-[12px] px-2 py-1.5 transition-[background-color,transform,scale] hover:bg-overlay-hover active:scale-[0.985]",
              i.due.done && "opacity-60"
            )}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                i.due!.onToggle?.();
              }}
              aria-label={i.due.done ? "Mark not done" : "Mark done"}
              className={cn(
                "mt-[3px] flex size-[15px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-200",
                i.due.done ? "border-success bg-success text-white" : "hover:bg-success/15"
              )}
              style={i.due.done ? undefined : { borderColor: i.color }}
            >
              {i.due.done && <Check className="size-2.5" strokeWidth={3.5} />}
            </button>
            <span className="min-w-0 flex-1">
              <span className={cn("block font-semibold leading-snug text-foreground", compact ? "line-clamp-2 text-[13px]" : "text-[14px]", i.due.done && "line-through")}>{i.title}</span>
              <span className="block truncate text-[11px] text-foreground-muted">
                Due {timeLabel(i.end)} · {i.source}
              </span>
            </span>
          </div>
        ) : (
          <a
            key={i.id}
            href={onOpenEvent ? undefined : (i.href ?? undefined)}
            target={i.href ? "_blank" : undefined}
            rel="noopener noreferrer"
            role={onOpenEvent ? "button" : undefined}
            onClick={onOpenEvent ? () => onOpenEvent(i) : undefined}
            className={cn("agenda-row group flex items-start gap-2 rounded-[12px] px-2 py-1.5 transition-colors", (i.href || onOpenEvent) && "cursor-pointer hover:bg-overlay-hover")}
          >
            <span className="mt-[2px] w-1 shrink-0 self-stretch rounded-full" style={{ background: i.color }} />
            <span className="min-w-0 flex-1">
              <span className={cn("block font-medium leading-snug text-foreground", compact ? "line-clamp-2 text-[13px]" : "text-[14px]")}>{i.title}</span>
              <span className="block truncate text-[11px] text-foreground-muted">
                {i.allDay
                  ? i.whole
                    ? `${i.whole.start.toFormat("LLL d")} – ${i.whole.end.toFormat("LLL d")}`
                    : "All day"
                  : i.whole
                    ? `${i.whole.start.toFormat("ccc")} ${timeLabel(i.whole.start)} – ${i.whole.end.toFormat("ccc")} ${timeLabel(i.whole.end)}`
                    : `${timeLabel(i.start)} – ${timeLabel(i.end)}`}{" "}
                · {i.source}
              </span>
              {i.location && !compact && (
                <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-foreground-subtle">
                  <MapPin className="size-3 shrink-0" /> {i.location}
                </span>
              )}
            </span>
            {i.href && !compact && <ExternalLink className="mt-1 size-3 shrink-0 text-foreground-subtle opacity-0 transition-opacity group-hover:opacity-100" />}
          </a>
        )}
        </motion.div>
      ))}
      </AnimatePresence>
    </div>
  );
}
