import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: "neutral" | "accent" | "danger" | "success" | "warning";
  className?: string;
}) {
  const toneClass = {
    neutral: "text-foreground",
    accent: "text-accent",
    danger: "text-danger",
    success: "text-success",
    warning: "text-warning",
  }[tone];

  return (
    <div className={cn("flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-surface p-4", className)}>
      {icon && <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-overlay-hover", toneClass)}>{icon}</div>}
      <div className="min-w-0">
        <p className={cn("text-[22px] font-semibold leading-none tracking-tight", toneClass)}>{value}</p>
        <p className="mt-1 text-[12px] text-foreground-subtle">{label}</p>
      </div>
    </div>
  );
}
