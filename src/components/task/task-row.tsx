"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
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
}

export function TaskRow({ task, timezone, onToggleComplete, onToggleStar, onDelete, onUpdated }: Props) {
  const [sweeping, setSweeping] = useState(false);
  const sweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Same as assignments: play the finish, then commit (which may remove the row).
  const [finishing, setFinishing] = useState(false);
  const done = task.completed || finishing;
  useEffect(() => () => {
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
  }, []);

  function handleToggle() {
    if (finishing) return;
    const next = !task.completed;
    if (!next) {
      onToggleComplete(task.id, false);
      return;
    }
    setSweeping(true);
    setFinishing(true);
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
    sweepTimer.current = setTimeout(() => {
      setSweeping(false);
      setFinishing(false);
      onToggleComplete(task.id, true);
    }, 520);
  }

  return (
    <motion.div
      initial={false}
      exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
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

      {onUpdated && (
        <PriorityFlag
          priority={task.priority}
          onChange={(next) => onUpdated(task.id, { priority: next })}
          className="relative z-10"
        />
      )}

      <AnimatedStarToggle starred={task.starred} onClick={() => onToggleStar(task.id, !task.starred)} className="relative z-10" />

      <button
        onClick={() => onDelete(task.id)}
        className="relative z-10 shrink-0 text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    </motion.div>
  );
}
