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
    <header className={cn("page-heading glass relative overflow-hidden rounded-[var(--radius-xl)] px-5 py-5 sm:px-7 sm:py-6", className)}>
      {/* A soft wash of the theme's accent in the corner, like light
          catching the glass. */}
      <span aria-hidden className="heading-glow pointer-events-none absolute -right-24 -top-28 -z-10 size-72 rounded-full" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:justify-between">
        <div className="min-w-0 sm:self-end">
          {eyebrow && <p className="page-eyebrow text-[11.5px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{eyebrow}</p>}
          <h1
            key={titleKey}
            className={cn(
              "page-title heading-in text-balance text-[30px] font-semibold leading-[1.05] tracking-[-0.04em] text-foreground sm:text-[42px]",
              aside && "max-sm:pr-14",
              eyebrow && "mt-2",
              titleKey && "cal-title"
            )}
          >
            {title}
          </h1>
          {subtitle && <div className="mt-2 text-[14.5px] text-foreground-muted">{subtitle}</div>}
        </div>
        {(actions || aside) && (
          // One right-hand column: the aside on top, actions at the bottom,
          // so they can never sit on top of each other (a short card used to
          // put both in the same corner). On phones the aside floats in the
          // top-right corner instead.
          <div className={cn("flex shrink-0 flex-col gap-3 sm:items-end", aside ? "sm:justify-between" : "sm:justify-end")}>
            {aside && <div className="max-sm:absolute max-sm:right-3.5 max-sm:top-3 max-sm:z-10">{aside}</div>}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
      </div>
      {footer}
    </header>
  );
}
