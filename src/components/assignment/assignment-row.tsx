"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { StatusBadge } from "@/components/status-badge";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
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
}

export function AssignmentRow({ assignment, timezone, onToggleComplete, onToggleStar, onUpdated }: AssignmentRowProps) {
  const [open, setOpen] = useState(false);
  const isDone = assignment.status === "completed";

  return (
    <>
      <motion.div
        whileHover={{ x: 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "group flex items-center gap-3 rounded-[var(--radius-md)] border border-transparent px-3 py-3",
          "hover:border-border hover:bg-white/[0.025] cursor-pointer"
        )}
        onClick={() => setOpen(true)}
      >
        <AnimatedCheckToggle
          done={isDone}
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete(assignment.id, !isDone);
          }}
        />

        <div className="min-w-0 flex-1">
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

        <div className="hidden shrink-0 text-xs text-foreground-muted sm:block">
          {formatDueDate(assignment.dueAt, timezone)}
        </div>

        <StatusBadge status={assignment.status} className="hidden shrink-0 md:inline-flex" />

        {assignment.pointsPossible != null && (
          <span className="hidden shrink-0 text-xs text-foreground-subtle lg:block">
            {assignment.pointsPossible} pts
          </span>
        )}

        <AnimatedStarToggle
          starred={assignment.starred}
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(assignment.id, !assignment.starred);
          }}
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
