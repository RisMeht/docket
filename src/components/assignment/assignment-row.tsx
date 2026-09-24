"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import { CompletionSweep } from "@/components/motion/completion-sweep";
import { PriorityFlag } from "@/components/priority-flag";
import { formatDueDate } from "@/lib/format";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { AssignmentDetail } from "@/components/assignment/assignment-detail";
import { SubmissionRequiredDialog } from "@/components/assignment/submission-required-dialog";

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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const sweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDone = assignment.status === "completed";

  function playSweepAndComplete() {
    setSweeping(true);
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
    sweepTimer.current = setTimeout(() => setSweeping(false), 550);
    onToggleComplete(assignment.id, true);
  }

  function handleToggle(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !isDone;
    if (!next) {
      onToggleComplete(assignment.id, false);
      return;
    }
    if (needsCanvasSubmission({ ...assignment, dueAt: assignment.dueAt ? new Date(assignment.dueAt) : null })) {
      setConfirmOpen(true);
      return;
    }
    playSweepAndComplete();
  }

  const submissionType = !compact && !isDone ? primarySubmissionType(assignment.submissionTypes) : null;

  return (
    <>
      <motion.div
        layout
        whileHover={{ x: 2 }}
        exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className={cn(
          "group relative flex items-center gap-3 overflow-hidden rounded-[var(--radius-md)] border border-transparent py-3 pl-3.5 pr-3",
          "hover:border-border hover:bg-overlay-hover cursor-pointer",
          assignment.hidden && "opacity-45 hover:opacity-70"
        )}
        onClick={() => setOpen(true)}
      >
        <span
          className="absolute inset-y-2 left-1 w-[3px] rounded-full opacity-70 transition-opacity group-hover:opacity-100"
          style={{ background: isDone ? "var(--foreground-subtle)" : assignment.course.color }}
        />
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

        {submissionType && (
          <span
            title={submissionType.label}
            className="relative z-10 hidden shrink-0 text-foreground-subtle xl:block"
          >
            <submissionType.icon className="size-3.5" />
          </span>
        )}

        <PriorityFlag
          priority={assignment.priority}
          onChange={(next) => onUpdated(assignment.id, { priority: next })}
          className="relative z-10"
        />

        {assignment.status === "missing" && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdated(assignment.id, { hidden: !assignment.hidden });
            }}
            title={assignment.hidden ? "Unhide — bring this back to Missing alerts" : "Hide from Missing alerts (stays in the Missing list, grayed out)"}
            aria-label={assignment.hidden ? "Unhide" : "Hide"}
            className={cn(
              "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground",
              !assignment.hidden && "opacity-0 group-hover:opacity-100"
            )}
          >
            {assignment.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </button>
        )}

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

      <SubmissionRequiredDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        htmlUrl={assignment.htmlUrl}
        onMarkDoneAnyway={playSweepAndComplete}
        onOpenAssignment={() => setOpen(true)}
      />
    </>
  );
}
