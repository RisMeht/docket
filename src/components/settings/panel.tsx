"use client";

import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { IconWeight } from "@/components/icons";

/**
 * One settings card: a title and a plain-words line about
 * what it does, then its controls. The shared page/tab reveal owns its
 * entrance, so a second animation never competes with it.
 */
export function Panel({
  id,
  title,
  description,
  action,
  className,
  children,
}: {
  id?: string;
  /** Kept so callers don't change; panels no longer draw an icon. */
  icon?: ComponentType<{ className?: string; weight?: IconWeight }>;
  tint?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** Position in its tab, for a gentle stagger. */
  index?: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn("glass relative scroll-mt-4 rounded-[var(--radius-xl)]", className)}
    >
      <header className="flex items-start gap-3.5 p-5 pb-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-foreground-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}

/** A labelled line inside a panel: what it is on the left, the control on
 * the right (stacks on phones). */
export function SettingRow({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6", className)}>
      <div className="min-w-0 sm:max-w-[45%]">
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-subtle">{hint}</p>}
      </div>
      <div className="min-w-0 sm:w-[min(340px,55%)]">{children}</div>
    </div>
  );
}
