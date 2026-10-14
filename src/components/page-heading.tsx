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
  footer,
  aside,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Changing it replays the title's little entrance (e.g. a new month). */
  titleKey?: string;
  /** Full-width row inside the card, under the heading (e.g. progress). */
  footer?: ReactNode;
  /** Sits beside the title, as part of the composition (e.g. progress rings). */
  aside?: ReactNode;
}) {
  return (
    <header className={cn("glass relative overflow-hidden rounded-[var(--radius-xl)] px-5 py-5 sm:px-7 sm:py-6", className)}>
      {/* A soft wash of the theme's accent in the corner, like light
          catching the glass. */}
      <span aria-hidden className="heading-glow pointer-events-none absolute -right-24 -top-28 -z-10 size-72 rounded-full" />
      <div className={cn("flex flex-col gap-4 sm:flex-row sm:justify-between", aside ? "sm:items-center" : "sm:items-end")}>
        <div className="min-w-0">
          {eyebrow && <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{eyebrow}</p>}
          <h1
            key={titleKey}
            className={cn(
              "heading-in text-balance text-[30px] font-semibold leading-[1.05] tracking-[-0.04em] text-foreground",
              aside ? "sm:text-[36px]" : "sm:text-[42px]",
              eyebrow && "mt-2",
              titleKey && "cal-title"
            )}
          >
            {title}
          </h1>
          {subtitle && <div className="mt-2 text-[14.5px] text-foreground-muted">{subtitle}</div>}
          {aside && actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {aside}
        {!aside && actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {footer}
    </header>
  );
}
