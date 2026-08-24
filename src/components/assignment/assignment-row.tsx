"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { StatusBadge } from "@/components/status-badge";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import { CompletionSweep } from "@/components/motion/completion-sweep";
import { PriorityFlag } from "@/components/priority-flag";
import { formatDueDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { AssignmentDetail } from "@/components/assignment/assignment-detail";

interface AssignmentRowProps {
  assignment: AssignmentDTO;
  timezone: string;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => void;
  onUpdated: (id: string, patch: Partial<AssignmentDTO>) => void;
  /** Drops secondary metadata (due date, points) that would otherwise crowd
   * out the name in a narrow container — viewport breakpoints alone can't
   * catch this since the container can be narrow on a wide screen (e.g. the
   * Calendar day sidebar). */
  compact?: boolean;
}

export function AssignmentRow({ assignment, timezone, onToggleComplete, onToggleStar, onUpdated, compact }: AssignmentRowProps) {
  const [open, setOpen] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const sweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDone = assignment.status === "completed";

  function handleToggle(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !isDone;
    if (next) {
      setSweeping(true);
      if (sweepTimer.current) clearTimeout(sweepTimer.current);
      sweepTimer.current = setTimeout(() => setSweeping(false), 550);
    }
    onToggleComplete(assignment.id, next);
  }

  return (
    <>
      <motion.div
        layout
        whileHover={{ x: 2 }}
        exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "group relative flex items-center gap-3 overflow-hidden rounded-[var(--radius-md)] border border-transparent px-3 py-3",
          "hover:border-border hover:bg-overlay-hover cursor-pointer"
        )}
        onClick={() => setOpen(true)}
      >
        <CompletionSweep play={sweeping} />

        <AnimatedCheckToggle done={isDone} onClick={handleToggle} className="relative z-10" />

        <div className="relative z-10 min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full" style={{ background: assignment.course.color }} />
            <span className="truncate text-[13px] font-medium text-foreground-muted">
              {assignment.course.courseCode ?? assignment.course.name}
            </span>
          </div>
          <p className={cn("truncate text-sm text-foreground", isDone && "text-foreground-subtle line-through")}>
            {assignment.name}
          </p>
        </div>

        {!compact && (
          <div className="relative z-10 hidden shrink-0 text-xs text-foreground-muted sm:block">
            {formatDueDate(assignment.dueAt, timezone)}
          </div>
        )}

        <StatusBadge
          status={assignment.status}
          className={cn("relative z-10 hidden shrink-0", compact ? "sm:inline-flex" : "md:inline-flex")}
        />

        {!compact && assignment.pointsPossible != null && (
          <span className="relative z-10 hidden shrink-0 text-xs text-foreground-subtle lg:block">
            {assignment.pointsPossible} pts
          </span>
        )}

        <PriorityFlag
          priority={assignment.priority}
          onChange={(next) => onUpdated(assignment.id, { priority: next })}
          className="relative z-10"
        />

        <AnimatedStarToggle
          starred={assignment.starred}
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(assignment.id, !assignment.starred);
          }}
          className="relative z-10"
        />
      </motion.div>

      <AssignmentDetail
        assignment={assignment}
        timezone={timezone}
        open={open}
        onOpenChange={setOpen}
        onToggleComplete={onToggleComplete}
        onToggleStar={onToggleStar}
        onUpdated={onUpdated}
      />
    </>
  );
}
