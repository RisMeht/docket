import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, type AssignmentStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

const VARIANT: Record<AssignmentStatus, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  completed: "success",
  excused: "neutral",
  missing: "danger",
  overdue: "warning",
  due_today: "accent",
  upcoming: "neutral",
  no_due_date: "neutral",
};

export function StatusBadge({ status, className }: { status: AssignmentStatus; className?: string }) {
  return (
    <Badge variant={VARIANT[status]} dot className={cn(className)}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export const PRIORITY_META: Record<"low" | "medium" | "high", { label: string; color: string }> = {
  low: { label: "Low", color: "var(--foreground-subtle)" },
  medium: { label: "Medium", color: "var(--warning)" },
  high: { label: "High", color: "var(--danger)" },
};
