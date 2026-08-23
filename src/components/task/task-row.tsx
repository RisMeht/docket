"use client";

import { Circle, CheckCircle2, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDueDate } from "@/lib/format";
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
    <div className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-transparent px-3 py-3 transition-colors hover:border-border hover:bg-white/[0.025]">
      <button
        onClick={() => onToggleComplete(task.id, !task.completed)}
        className="shrink-0 text-foreground-subtle transition-colors hover:text-accent"
      >
        {task.completed ? <CheckCircle2 className="size-5 text-success" /> : <Circle className="size-5" />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm text-foreground", task.completed && "text-foreground-subtle line-through")}>
          {task.title}
        </p>
        {task.description && <p className="truncate text-xs text-foreground-subtle">{task.description}</p>}
      </div>

      {task.dueAt && <div className="hidden shrink-0 text-xs text-foreground-muted sm:block">{formatDueDate(task.dueAt, timezone)}</div>}

      <button onClick={() => onToggleStar(task.id, !task.starred)} className="shrink-0 text-foreground-subtle transition-colors hover:text-warning">
        <Star className={cn("size-4", task.starred && "fill-warning text-warning")} />
      </button>

      <button
        onClick={() => onDelete(task.id)}
        className="shrink-0 text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
