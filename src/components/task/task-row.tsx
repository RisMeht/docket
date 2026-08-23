"use client";

import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDueDate } from "@/lib/format";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import type { TaskDTO } from "@/lib/types";

interface Props {
  task: TaskDTO;
  timezone: string;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => void;
  onDelete: (id: string) => void;
}

export function TaskRow({ task, timezone, onToggleComplete, onToggleStar, onDelete }: Props) {
  return (
    <motion.div
      whileHover={{ x: 2 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-transparent px-3 py-3 hover:border-border hover:bg-white/[0.025]"
    >
      <AnimatedCheckToggle done={task.completed} onClick={() => onToggleComplete(task.id, !task.completed)} />

      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm text-foreground", task.completed && "text-foreground-subtle line-through")}>
          {task.title}
        </p>
        {task.description && <p className="truncate text-xs text-foreground-subtle">{task.description}</p>}
      </div>

      {task.dueAt && (
        <div className="hidden shrink-0 text-xs text-foreground-muted sm:block">{formatDueDate(task.dueAt, timezone)}</div>
      )}

      <AnimatedStarToggle starred={task.starred} onClick={() => onToggleStar(task.id, !task.starred)} />

      <button
        onClick={() => onDelete(task.id)}
        className="shrink-0 text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    </motion.div>
  );
}
