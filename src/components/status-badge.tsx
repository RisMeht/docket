import { STATUS_LABEL, type AssignmentStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

// Notion's actual status-property language: a small colored dot next to
// plain text, not a colored pill — color used sparingly, not everywhere.
const DOT_COLOR: Record<AssignmentStatus, string> = {
  completed: "var(--success)",
  excused: "var(--foreground-subtle)",
  missing: "var(--danger)",
  overdue: "var(--warning)",
  due_today: "var(--accent)",
  upcoming: "var(--foreground-subtle)",
  no_due_date: "var(--foreground-subtle)",
};

export function StatusBadge({ status, className }: { status: AssignmentStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground-muted", className)}>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: DOT_COLOR[status] }} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export const PRIORITY_META: Record<"low" | "medium" | "high", { label: string; color: string; marks: string }> = {
  // marks: a second cue beyond color (like Reminders), so levels read at a glance.
  low: { label: "Low", color: "var(--foreground-subtle)", marks: "!" },
  medium: { label: "Medium", color: "var(--priority-medium)", marks: "!!" },
  high: { label: "High", color: "var(--priority-high)", marks: "!!!" },
};
