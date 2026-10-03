"use client";

import { memo, useEffect, useRef, useState } from "react";
import { collapseRow, useCollapseOnExit, useExpandOnEnter, useFlipOnMove } from "@/components/motion/presence";
import { Trash2 } from "@/components/icons";
import { cn } from "@/lib/utils";
import { formatDueDate } from "@/lib/format";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import { CompletionSweep } from "@/components/motion/completion-sweep";
import { PriorityFlag } from "@/components/priority-flag";
import { PRIORITY_META } from "@/components/status-badge";
import type { TaskDTO } from "@/lib/types";

interface Props {
  task: TaskDTO;
  timezone: string;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => void;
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
}

export const TaskRow = memo(function TaskRow({ task, timezone, onToggleComplete, onToggleStar, onDelete, onUpdated, leavesOnToggle, glideOnMove = true, animateLayout = false }: Props) {
  const [leaving, setLeaving] = useState<boolean | null>(null);
  const committed = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);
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
  const [sweeping, setSweeping] = useState(false);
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
    setSweeping(next);
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
    // Leaving rows: start gliding away almost immediately, overlapping the
    // check + sweep, so it's one continuous motion with no pause.
    sweepTimer.current = setTimeout(
      () => {
        if (leavesOnToggle) setLeaving(next);
        else {
          setSweeping(false);
          onToggleComplete(task.id, next);
        }
      },
      leavesOnToggle ? (next ? 200 : 60) : next ? 440 : 280
    );
  }

  return (
    <div
      ref={rowRef}
      data-row
      data-task-id={task.id}
      className="group relative flex items-center gap-3 overflow-hidden rounded-[var(--radius-md)] border border-transparent py-3 pl-3.5 pr-3 hover:border-border hover:bg-overlay-hover"
    >
      <span
        className="absolute inset-y-2 left-1 w-[3px] rounded-full opacity-70 transition-opacity group-hover:opacity-100"
        style={{ background: done ? "var(--foreground-subtle)" : task.priority ? PRIORITY_META[task.priority].color : "var(--accent)" }}
      />
      <CompletionSweep play={sweeping} />

      <AnimatedCheckToggle done={done} onClick={handleToggle} className="relative z-10" />

      <div className="relative z-10 min-w-0 flex-1">
        <p className={cn("truncate text-sm text-foreground", done && "text-foreground-subtle line-through")}>
          {task.title}
        </p>
        {task.description && <p className="truncate text-xs text-foreground-subtle">{task.description}</p>}
      </div>

      {task.dueAt && (
        <div className="relative z-10 hidden shrink-0 text-xs text-foreground-muted sm:block">
          {formatDueDate(task.dueAt, timezone)}
        </div>
      )}

      {onUpdated && task.priority && (
        <PriorityFlag
          priority={task.priority}
          onChange={(next) => onUpdated(task.id, { priority: next })}
          className="relative z-10"
        />
      )}

      <AnimatedStarToggle starred={task.starred} onClick={() => onToggleStar(task.id, !task.starred)} className="relative z-10" />

      <button
        onClick={() => onDelete(task.id)}
        aria-label="Delete task"
        className="relative z-10 shrink-0 text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
});
