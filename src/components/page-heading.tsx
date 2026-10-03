import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The top of every main page: a small eyebrow, a big title, an optional
 * line under it, and actions on the right — on a liquid-glass card, so the
 * text stays readable over any background scene.
 */
export function PageHeading({
  eyebrow,
  title,
  subtitle,
  actions,
  className,
  titleKey,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Changing it replays the title's little entrance (e.g. a new month). */
  titleKey?: string;
}) {
  return (
    <header className={cn("glass relative flex flex-col gap-4 rounded-[var(--radius-xl)] px-5 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:py-5", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{eyebrow}</p>}
        <h1
          key={titleKey}
          className={cn(
            "text-balance text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-foreground sm:text-[34px]",
            eyebrow && "mt-1.5",
            titleKey && "cal-title"
          )}
        >
          {title}
        </h1>
        {subtitle && <div className="mt-2 text-[14.5px] text-foreground-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
