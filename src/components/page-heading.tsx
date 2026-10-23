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
    <header className={cn("glass relative overflow-hidden rounded-[var(--radius-xl)] px-5 py-4 sm:px-6 sm:py-5", className)}>
      {/* A soft wash of the theme's accent in the corner, like light
          catching the glass. */}
      <span aria-hidden className="heading-glow pointer-events-none absolute -right-24 -top-28 -z-10 size-72 rounded-full" />
      <div className={cn("flex flex-col gap-3 sm:flex-row sm:justify-between", aside ? "sm:items-stretch" : "sm:items-end")}>
        <div className="min-w-0 sm:self-end">
          {eyebrow && <p className="text-[13px] font-medium text-foreground-muted">{eyebrow}</p>}
          <h1
            key={titleKey}
            className={cn(
              "heading-in text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-foreground sm:text-[28px]",
              aside && "max-sm:pr-14",
              eyebrow && "mt-1",
              titleKey && "cal-title"
            )}
          >
            {title}
          </h1>
          {subtitle && <div className="mt-1 text-[14px] text-foreground-muted">{subtitle}</div>}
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
