"use client";

import { useEffect, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { ArrowRight, Clock } from "@/components/icons";
import { useAssignments, useTasks } from "@/lib/hooks";
import { openAssignment, openTask } from "@/lib/open-item";
import { primarySubmissionType } from "@/lib/submission-types";
import { cn } from "@/lib/utils";
import { openFocusRoom } from "@/components/focus/focus-room";

type Next = { kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string | null; due: number; how: string | null; turnIn: boolean };

/** How long is left. Past a day it agrees with the "Due tomorrow / Friday"
 * line below it: rounding 39 hours up used to say "in 2 days" for
 * tomorrow afternoon. */
export function untilLabel(ms: number, due?: DateTime, now?: DateTime) {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `in ${h} h ${min % 60} min` : `in ${h} h`;
  if (h < 48) return h === 24 ? "in 1 day" : `in 1 day ${h - 24} h`;
  const d = due && now ? Math.round(due.startOf("day").diff(now.startOf("day"), "days").days) : Math.floor(h / 24);
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

/**
 * The answer to "what's next?": the soonest thing still to do, how long is
 * left, and one button to get on with it. Hidden when nothing is due in
 * the next two weeks.
 */
export function UpNext() {
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const tz = timezone ?? "America/New_York";

  const next = useMemo<Next | null>(() => {
    const horizon = now + 14 * 86_400_000;
    const items: Next[] = [];
    for (const a of assignments) {
      if (!a.dueAt || a.hidden || a.submittedAt || a.status === "completed" || a.status === "excused") continue;
      const due = Date.parse(a.dueAt);
      if (due <= now || due > horizon) continue;
      const kind = primarySubmissionType(a.submissionTypes);
      const online = a.submissionTypes.some((t) => t.startsWith("online_"));
      items.push({ kind: "assignment", id: a.id, title: a.name, course: a.course.courseCode ?? a.course.name, color: a.course.color, due, how: kind?.label ?? null, turnIn: online });
    }
    for (const t of tasks) {
      if (!t.dueAt || t.completed) continue;
      const due = Date.parse(t.dueAt);
      if (due <= now || due > horizon) continue;
      items.push({ kind: "task", id: t.id, title: t.title, course: null, color: null, due, how: "Your task", turnIn: false });
    }
    return items.sort((x, y) => x.due - y.due)[0] ?? null;
  }, [assignments, tasks, now]);

  if (!next) return null;
  const left = next.due - now;
  const urgent = left < 3 * 3_600_000;
  const soon = left < 24 * 3_600_000;
  const due = DateTime.fromMillis(next.due, { zone: tz });
  const today = DateTime.now().setZone(tz);
  const day = due.hasSame(today, "day") ? "today" : due.hasSame(today.plus({ days: 1 }), "day") ? "tomorrow" : due.toFormat("cccc");
  const open = () => (next.kind === "assignment" ? openAssignment(next.id) : openTask(next.id));

  return (
    <section
      data-tour="up-next"
      className="glass @container/next group relative mt-4 cursor-pointer overflow-hidden rounded-[var(--radius-xl)] p-5 sm:px-6 max-sm:p-4"
      onClick={open}
    >
      <div className="flex items-center gap-2 text-[13px] font-medium text-foreground-muted">
        <span className="shrink-0 whitespace-nowrap text-foreground">Up next</span>
        {next.course && (
          <>
            <span aria-hidden className="text-foreground-subtle">·</span>
            <span className="size-2 shrink-0 rounded-full" style={{ background: next.color ?? "var(--accent)" }} />
            <span className="min-w-0 flex-1 truncate">{next.course}</span>
          </>
        )}
        <span className={cn("ml-auto shrink-0 font-semibold tabular-nums", urgent ? "text-danger" : soon ? "text-warning" : "text-foreground")}>{untilLabel(left, due, today)}</span>
      </div>
      <div className="mt-2 flex flex-col items-start justify-between gap-4 @min-[30rem]/next:flex-row @min-[30rem]/next:items-end">
        <div className="min-w-0">
          <h2 className="text-balance text-[20px] font-semibold leading-snug tracking-[-0.02em] text-foreground [overflow-wrap:anywhere] sm:text-[24px]">{next.title}</h2>
          <p className="mt-1 text-[14px] text-foreground-muted">
            Due {day} at {due.toFormat("h:mm a")}
            {next.how && <> · {next.how}</>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 max-sm:hidden">
        <button
          onClick={(e) => {
            e.stopPropagation();
            openFocusRoom(next.kind, next.id);
          }}
          className="glass-control flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground"
        >
          <Clock className="size-4" /> Focus
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            open();
          }}
          className="glass-tint flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground"
        >
          {next.turnIn ? "Turn it in" : "Open"}
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
        </div>
      </div>
    </section>
  );
}
