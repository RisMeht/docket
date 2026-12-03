import type { ReactNode } from "react";
import { GlowLight } from "@/components/rewards/glow-light";
import { cn } from "@/lib/utils";

/**
 * The top of every main page: a clear title, an optional context line, an optional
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
  glow = false,
  level = 1,
}: {
  /** Room for a glow bought in the Rewards shop (shows only while one is
   * equipped; see glow-light.tsx and html[data-glow] in globals.css). */
  glow?: boolean;
  level?: 1 | 2;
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
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <header className={cn("page-heading glass @container/heading relative overflow-hidden rounded-[var(--radius-xl)] px-4 py-3.5 sm:px-6 sm:py-5", glow && "has-glow", className)}>
      {glow && <GlowLight />}
      <div className={cn("flex flex-col gap-3 sm:gap-4 @min-[36rem]/heading:flex-row @min-[36rem]/heading:justify-between", aside ? "@min-[36rem]/heading:items-stretch" : "@min-[36rem]/heading:items-end")}>
        <div className="min-w-0 @min-[36rem]/heading:self-end">
          {eyebrow && <p className="text-[13px] font-medium text-foreground-muted">{eyebrow}</p>}
          <Heading
            key={titleKey}
            className={cn(
              "text-balance text-[23px] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground [overflow-wrap:anywhere] sm:text-[27px]",
              eyebrow && "mt-1",
              titleKey && "cal-title"
            )}
          >
            {title}
          </Heading>
          {subtitle && <div className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-foreground-muted">{subtitle}</div>}
        </div>
        {(actions || aside) && (
          // Use the card's available width, including when a sidebar or
          // browser zoom narrows it. Compact headings keep everything in flow.
          <div className={cn("flex min-w-0 flex-wrap items-center justify-between gap-3 @min-[36rem]/heading:shrink-0", aside && "max-sm:flex-nowrap max-sm:gap-2", "@min-[36rem]/heading:flex-col @min-[36rem]/heading:items-end", aside ? "@min-[36rem]/heading:justify-between" : "@min-[36rem]/heading:justify-end")}>
            {/* Phones: the actions lead and the aside rides at the end of the same row. */}
            {aside && <div className="min-w-0 max-sm:order-2 max-sm:ml-auto">{aside}</div>}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
      </div>
      {footer}
    </header>
  );
}
