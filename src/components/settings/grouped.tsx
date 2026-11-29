"use client";

import type { ComponentType, CSSProperties, ReactNode } from "react";
import { ChevronRight, type IconWeight } from "@/components/icons";
import { cn } from "@/lib/utils";
import { IconTile as SharedIconTile } from "@/components/ui/grouped-list";

type Icon = ComponentType<{ className?: string; weight?: IconWeight; style?: CSSProperties }>;

/** The shared squircle tile, taking an icon component and a colour. */
export function IconTile({ icon: Glyph, color, size = "md", className }: { icon: Icon; color: string; size?: "md" | "lg"; className?: string }) {
  return (
    <SharedIconTile tile={color} size={size} className={className}>
      <Glyph weight="bold" />
    </SharedIconTile>
  );
}

/** Sidebar and search rows: icon tile, title, a quiet detail, a trailing
 * accessory. Lists inside cards use the shared GroupedList / GroupedRow. */
export function SettingsRow({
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
        // The selection is the sidebar's one sliding pill; each row keeps its
        // own hover layer (hover-surface), so nothing flickers as it slides.
        "settings-row hover-surface group relative z-[1] flex min-h-11 w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left text-foreground outline-none",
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
