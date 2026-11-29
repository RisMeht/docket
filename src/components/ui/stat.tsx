import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A number with a small label under it: "3 / missing", "92% / average".
 * The value uses the rounded face and tabular figures so counts that
 * change don't jiggle. Keep labels short and lowercase-sentence style.
 */
export function Stat({
  value,
  label,
  tone,
  size = "md",
  className,
}: {
  value: React.ReactNode;
  label: React.ReactNode;
  /** Colours the value. Leave unset for plain foreground. */
  tone?: "accent" | "success" | "warning" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span
        className={cn(
          "lg-stat-value",
          size === "sm" ? "text-[17px]" : size === "lg" ? "text-[34px]" : "text-[24px]",
          tone === "accent" && "text-accent",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-danger",
          !tone && "text-foreground"
        )}
      >
        {value}
      </span>
      <span className="truncate text-[12px] font-medium text-foreground-muted">{label}</span>
    </div>
  );
}
