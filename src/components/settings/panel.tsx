"use client";

import type { ComponentType, ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { IconWeight } from "@/components/icons";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * One settings card: a tinted icon, a title and a plain-words line about
 * what it does, then its controls. The glass card animates itself in (never
 * a wrapper around it) so the frost stays crisp the whole way.
 */
export function Panel({
  id,
  icon: Icon,
  tint = "var(--accent)",
  title,
  description,
  action,
  index = 0,
  className,
  children,
}: {
  id?: string;
  icon: ComponentType<{ className?: string; weight?: IconWeight }>;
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
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE, delay: 0.05 + index * 0.07 }}
      className={cn("glass relative scroll-mt-4 rounded-[var(--radius-xl)]", className)}
    >
      <header className="flex items-start gap-3.5 p-5 pb-4">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-[13px]"
          style={{ background: `color-mix(in srgb, ${tint} 15%, transparent)`, color: tint }}
        >
          <Icon className="size-[19px]" weight="duotone" />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-foreground-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children && <div className="px-5 pb-5">{children}</div>}
    </motion.section>
  );
}

/** A labelled line inside a panel: what it is on the left, the control on
 * the right (stacks on phones). */
export function SettingRow({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6", className)}>
      <div className="min-w-0 sm:max-w-[45%]">
        <p className="text-[13.5px] font-medium text-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-subtle">{hint}</p>}
      </div>
      <div className="min-w-0 sm:w-[min(340px,55%)]">{children}</div>
    </div>
  );
}
