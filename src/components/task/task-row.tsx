"use client";

import { SwipeRow } from "@/components/motion/swipe-row";
import { memo, useEffect, useRef, useState } from "react";
import { afterPaint, useOptimisticValue } from "@/lib/quick-action";
import { collapseRow, useCollapseOnExit, useExpandOnEnter, useFlipOnMove } from "@/components/motion/presence";
import { Trash2 } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useDueLabel } from "@/components/today/due-style";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import { PriorityFlag } from "@/components/priority-flag";
import type { TaskDTO } from "@/lib/types";
import { openTask } from "@/lib/open-item";
import { Bell, ListChecks, Repeat, Clock, Link2 } from "@/components/icons";
import { useCourses } from "@/lib/hooks";
import { friendlyCourseName } from "@/lib/course-name";
import { formatClock, formatMinutes, useFocusElapsed } from "@/components/task/focus-timer";

/** The small line under a task: in progress, its class, steps, links, repeat, reminder, time,
 * or its notes when there's nothing else to show. */
function TaskMeta({ task, due }: { task: TaskDTO; due?: string | null }) {
  const { courses } = useCourses();
  const elapsed = useFocusElapsed(task.id);
  const course = task.courseId ? courses.find((c) => c.id === task.courseId) : undefined;
  const steps = task.subtasks ?? [];
  const done = steps.filter((x) => x.done).length;
  const bits: React.ReactNode[] = [];
  if (elapsed !== null) bits.push(<span key="f" className="flex items-center gap-1 font-semibold tabular-nums text-accent"><span className="size-1.5 animate-pulse rounded-full bg-accent" />{formatClock(elapsed)}</span>);
  if (task.status === "doing" && !task.completed) bits.push(<span key="p" className="flex items-center gap-1 font-semibold text-accent"><span className="size-1.5 rounded-full bg-accent" />In progress</span>);
  if (course) bits.push(<span key="c" className="flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ background: course.color }} />{friendlyCourseName(course.courseCode, course.name)}</span>);
  if (steps.length) bits.push(<span key="s" className="flex items-center gap-1"><ListChecks className="size-3" />{done}/{steps.length}</span>);
  if (task.links?.length) bits.push(<span key="l" className="flex items-center gap-1"><Link2 className="size-3" />{task.links.length}</span>);
  if (task.repeat) bits.push(<Repeat key="r" className="size-3" aria-label="Repeats" />);
  if (task.reminderAt && !task.completed) bits.push(<Bell key="b" className="size-3" aria-label="Has a reminder" />);
  if (task.estimateMinutes) bits.push(<span key="e" className="flex items-center gap-1"><Clock className="size-3" />{task.focusMinutes ? `${formatMinutes(task.focusMinutes)}/` : ""}{formatMinutes(task.estimateMinutes)}</span>);
  if (due) bits.push(<span key="d" className="shrink-0 tabular-nums">{due}</span>);
  if (!bits.length) return task.description ? <p className="truncate text-xs text-foreground-subtle">{task.description}</p> : null;
  return <div className="mt-0.5 flex min-w-0 items-center gap-2.5 overflow-hidden whitespace-nowrap text-xs text-foreground-subtle">{bits}</div>;
}

interface Props {
  task: TaskDTO;
  timezone: string;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => unknown;
  onDelete: (id: string) => void;
  onUpdated?: (id: string, patch: Partial<TaskDTO>) => void;
  /** The row disappears from this list once toggled (e.g. To-do lists):
   * it collapses itself first, then saves — so the list update has nothing
   * left to animate and can't jump. */
  leavesOnToggle?: boolean;
  /** Duplicate previews don't share FLIP history with the primary task row. */
  glideOnMove?: boolean;
  /** Parent owns transform/opacity layout motion (Today dashboard). */
  animateLayout?: boolean;
  /** Narrow places (Today's side panel): the title gets two lines and the
   * due time moves under it, so the name is never squeezed out. */
  compact?: boolean;
}

export const TaskRow = memo(function TaskRow({ task, timezone, onToggleComplete, onToggleStar, onDelete, onUpdated, leavesOnToggle, glideOnMove = true, animateLayout = false, compact = false }: Props) {
  const dueLabel = useDueLabel();
  // Opens the full task window (TaskDeepLink in the app layout).
  const openDetail = () => openTask(task.id);
  const [leaving, setLeaving] = useState<boolean | null>(null);
  const committed = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);
  // The star flips on the frame you tap; the shared list catches up after paint.
  const [starred, setStarredNow, resetStar] = useOptimisticValue(task.starred);
  const toggleStarNow = () => {
    const next = !starred;
    setStarredNow(next);
    afterPaint(() => void Promise.resolve(onToggleStar(task.id, next)).then((ok) => { if (ok === false) resetStar(); }));
  };
  // Removed by the list (another view, a filter): close up smoothly.
  useCollapseOnExit(rowRef, true, !animateLayout);
  // Added to a list that's already showing (starred, un-done…): slide in.
  useExpandOnEnter(rowRef, { fade: true, skip: animateLayout });
  // Re-sorted after a sync, or moved to another day: glide there.
  useFlipOnMove(rowRef, !animateLayout && glideOnMove ? `task-${task.id}` : undefined);
  // Toggled in a list it no longer belongs in: close all the way up —
  // gap and all — and only then save, so the list has nothing left to jump.
  useEffect(() => {
    const el = rowRef.current;
    if (leaving === null || !el || committed.current) return;
    const next = leaving;
    void collapseRow(el).then(() => {
      if (committed.current) return;
      committed.current = true;
      onToggleComplete(task.id, next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const sweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Same as assignments: play the finish, then commit (which may remove the row).
  const [pending, setPending] = useState<boolean | null>(null);
  const done = pending ?? task.completed;
  // Hold the new look until the real data agrees (no one-frame flicker
  // back), with a fail-safe in case the save never lands.
  if (pending !== null && (task.completed) === pending) setPending(null);
  useEffect(() => {
    if (pending === null) return;
    const t = setTimeout(() => setPending(null), 4000);
    return () => clearTimeout(t);
  }, [pending]);
  useEffect(() => () => {
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
  }, []);

  function handleToggle() {
    if (pending !== null) return;
    const next = !task.completed;
    setPending(next);
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
    // Leaving rows: start gliding away almost immediately, overlapping the
    // check + sweep, so it's one continuous motion with no pause.
    sweepTimer.current = setTimeout(
      () => {
        if (leavesOnToggle) setLeaving(next);
        else afterPaint(() => onToggleComplete(task.id, next));
      },
      leavesOnToggle ? (next ? 200 : 60) : 0
    );
  }

  const due = task.dueAt ? dueLabel(task.dueAt, timezone) : null;

  return (
    // The whole row opens the task (like assignment rows); the check, star,
    // flag and delete keep their own clicks. Phones: swipe right = done,
    // left = star.
    <SwipeRow onRight={handleToggle} onLeft={toggleStarNow} done={done} starred={starred}>
    <div
      ref={rowRef}
      data-row
      data-task-id={task.id}
      role="button"
      tabIndex={0}
      onClick={openDetail}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openDetail();
        }
      }}
      className={cn(
        "group relative flex cursor-pointer gap-3 overflow-hidden rounded-[var(--radius-md)] border border-transparent transition-[background-color] duration-200 hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
        compact ? "items-start py-2 pl-2.5 pr-2" : "items-center py-3 pl-3.5 pr-3"
      )}
    >
      <AnimatedCheckToggle done={done} onClick={(e) => { e.stopPropagation(); handleToggle(); }} className={cn("relative z-10", compact && "mt-px")} />

      <span className="min-w-0 flex-1">
        <span className={cn("row-title block text-sm text-foreground transition-colors duration-300", compact ? "line-clamp-2 break-words font-medium leading-snug" : "truncate", done && "text-foreground-subtle")}>
          <span className={cn("strike-draw", done && "is-struck")}>{task.title}</span>
        </span>
        <TaskMeta task={task} due={compact ? due : null} />
      </span>

      {!compact && due && <div className="relative z-10 hidden shrink-0 text-xs text-foreground-muted sm:block">{due}</div>}

      {onUpdated && task.priority && (
        <span onClick={(e) => e.stopPropagation()} className="relative z-10 flex shrink-0">
          <PriorityFlag priority={task.priority} onChange={(next) => onUpdated(task.id, { priority: next })} />
        </span>
      )}

      <AnimatedStarToggle
        starred={starred}
        onClick={(e) => { e.stopPropagation(); toggleStarNow(); }}
        className={cn("relative z-10", compact && "-mt-0.5", !starred && "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100")}
      />

      {!compact && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
          aria-label="Delete task"
          // Phones: delete lives in the task's sheet, so rows stay calm.
          className="relative z-10 shrink-0 text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden [@media(hover:none)]:opacity-100"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
    </SwipeRow>
  );
});
