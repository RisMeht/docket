"use client";

import type { ComponentType, CSSProperties, ReactNode } from "react";
import { ChevronRight, type IconWeight } from "@/components/icons";
import { cn } from "@/lib/utils";

type Icon = ComponentType<{ className?: string; weight?: IconWeight; style?: CSSProperties }>;

/**
 * A small coloured squircle with a white glyph, like the icons down the side
 * of Apple's System Settings. Lit from the top so it reads as glass.
 * (Page-local until the shared design-language version lands.)
 */
export function IconTile({ icon: Glyph, color, size = "md", className }: { icon: Icon; color: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "lg" ? "size-10 rounded-[12px]" : size === "sm" ? "size-6 rounded-[7px]" : "size-7 rounded-[8px]";
  const glyph = size === "lg" ? "size-[22px]" : size === "sm" ? "size-[14px]" : "size-4";
  return (
    <span
      aria-hidden
      className={cn("relative flex shrink-0 items-center justify-center text-white", box, className)}
      style={{
        background: `linear-gradient(180deg, color-mix(in srgb, ${color} 78%, white) 0%, ${color} 55%, color-mix(in srgb, ${color} 88%, black) 100%)`,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1px 0 rgba(0,0,0,0.12), 0 1px 2px rgba(15,23,42,0.18)",
      }}
    >
      <Glyph className={glyph} weight="bold" />
    </span>
  );
}

/** A labelled group of rows on one glass card (Apple's inset grouped list). */
export function GroupedList({ label, footer, card, children, className }: { label?: ReactNode; footer?: ReactNode; card?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col", className)}>
      {label && (
        <p className={cn("text-[12px] font-semibold", card ? "glass-text mb-1.5 ml-1 w-fit !px-2.5 !py-0.5 text-foreground-muted" : "px-3 pb-1 text-foreground-subtle")}>{label}</p>
      )}
      <div className={cn("flex flex-col", card ? "glass grouped-card relative overflow-hidden rounded-[var(--radius-lg)] p-1" : "gap-0.5")}>{children}</div>
      {footer && <p className="px-3 pt-1.5 text-[12px] leading-relaxed text-foreground-subtle">{footer}</p>}
    </div>
  );
}

/** One row: icon tile, title, a quiet detail, and a trailing accessory. */
export function GroupedRow({
  icon,
  color,
  title,
  detail,
  trailing,
  selected,
  chevron,
  onClick,
  className,
}: {
  icon?: Icon;
  color?: string;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
  selected?: boolean;
  chevron?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "settings-row group relative z-[1] flex min-h-11 w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left outline-none transition-colors duration-200",
        selected ? "text-foreground" : "text-foreground hover:bg-overlay-hover",
        "focus-visible:ring-2 focus-visible:ring-accent/50",
        className
      )}
    >
      {icon && color && <IconTile icon={icon} color={color} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium leading-tight">{title}</span>
        {detail && <span className="mt-0.5 block truncate text-[12px] leading-tight text-foreground-subtle">{detail}</span>}
      </span>
      {trailing}
      {chevron && <ChevronRight className="size-4 shrink-0 text-foreground-subtle/70" />}
    </button>
  );
}
