import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A card with its own heading row: the one way Docket groups things. The
 * heading lives inside the glass (never on a floating pill), with a count
 * or a short hint and at most one action on the right.
 */
export function SectionCard({
  title,
  icon,
  count,
  hint,
  action,
  tone,
  className,
  bodyClassName,
  children,
}: {
  title: ReactNode;
  icon?: ReactNode;
  count?: number;
  hint?: ReactNode;
  action?: ReactNode;
  /** Colors the icon and title, for sections that need attention. */
  tone?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("glass relative rounded-[var(--radius-lg)]", className)}>
      <header className="flex min-h-11 items-center gap-2 px-4 pb-1 pt-3">
        {icon && (
          <span className="flex shrink-0 items-center" style={tone ? { color: tone } : undefined}>
            {icon}
          </span>
        )}
        <h2 className="min-w-0 truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {count != null && <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{count}</span>}
        {(hint || action) && (
          <div className="ml-auto flex shrink-0 items-center gap-3 text-[13px] text-foreground-muted">
            {hint}
            {action}
          </div>
        )}
      </header>
      <div className={bodyClassName ?? "px-1 pb-1"}>{children}</div>
    </section>
  );
}
