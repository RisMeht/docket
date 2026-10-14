"use client";

import { Flame, Flower2, GraduationCap, Lightbulb, Moon, Orbit, Sparkles, Sun, Target, Trees, Waves, Zap } from "@/components/icons";
import { ICON_STYLES, itemById } from "@/lib/rewards/catalog";
import { cn } from "@/lib/utils";

const GLYPHS = { Sparkles, Flame, Zap, Moon, Sun, Trees, Waves, Flower2, Orbit, Target, Lightbulb, GraduationCap } as const;

/** A profile icon tile: gradient square with its glyph. */
export function IconTile({ id, className }: { id: string; className?: string }) {
  const style = ICON_STYLES[id];
  if (!style) return null;
  const Glyph = GLYPHS[style.glyph as keyof typeof GLYPHS];
  return (
    <span className={cn("flex size-full items-center justify-center rounded-full text-white", className)} style={{ background: `linear-gradient(145deg, ${style.from}, ${style.to})` }}>
      <Glyph className="size-[52%]" weight="bold" />
    </span>
  );
}

/** The student's avatar: equipped icon and frame, or their initials. */
export function RewardAvatar({ initials, icon, frame, className, style }: { initials: string; icon: string | null; frame: string | null; className?: string; style?: React.CSSProperties }) {
  const frameClass = frame ? frame.replace("frame-", "frame-") : "";
  return (
    <span className={cn("reward-avatar size-8 shrink-0", frameClass, className)} style={style}>
      {icon && ICON_STYLES[icon] ? (
        <IconTile id={icon} />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">{initials}</span>
      )}
    </span>
  );
}

/** Level ring: the level number inside a progress circle. */
export function LevelRing({ level, progress, size = 64, stroke = 6 }: { level: number; progress: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="lvl-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3b82f6" />
            <stop offset="1" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#lvl-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0.02, Math.min(1, progress)))}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <span className="absolute text-center leading-none">
        <span className="block text-[9px] font-bold uppercase tracking-[0.08em] text-foreground-subtle">Level</span>
        <span className="block text-[20px] font-bold tabular-nums tracking-tight text-foreground">{level}</span>
      </span>
    </span>
  );
}

export function priceLabel(id: string) {
  const item = itemById(id);
  return item ? item.price : 0;
}
