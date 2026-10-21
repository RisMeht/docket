"use client";

import { motion } from "framer-motion";
import { Flame, Flower2, GraduationCap, Lightbulb, Moon, Orbit, Sparkles, Sun, Target, Trees, Waves, Zap, Star, Heart, Palette, Footprints, Flag, Camera, Pin, Palmtree, PenLine, Clock, Users } from "@/components/icons";
import { ICON_STYLES } from "@/lib/rewards/catalog";
import { Crystal, Flame as FlameArt, Gem } from "@/components/rewards/art";
import { cn } from "@/lib/utils";

const GLYPHS = { Sparkles, Flame, Zap, Moon, Sun, Trees, Waves, Flower2, Orbit, Target, Lightbulb, GraduationCap, Star, Heart, Palette, Footprints, Flag, Camera, Pin, Palmtree, PenLine, Clock, Users } as const;

/** A profile icon tile: gradient disc with its glyph. */
export function IconTile({ id, className }: { id: string; className?: string }) {
  const style = ICON_STYLES[id];
  if (!style) return null;
  const Glyph = GLYPHS[style.glyph as keyof typeof GLYPHS];
  return (
    <span className={cn("relative flex size-full items-center justify-center overflow-hidden rounded-full text-white", className)} style={{ background: `linear-gradient(145deg, ${style.from}, ${style.to})` }}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent" />
      {style.art === "gem" ? <Gem className="relative size-[58%]" /> : style.art === "crystal" ? <Crystal className="relative size-[58%]" /> : style.art === "flame" ? <FlameArt className="relative h-[62%] w-[46%]" /> : <Glyph className="relative size-[52%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" weight="bold" />}
    </span>
  );
}

/** The student's avatar: equipped icon and frame, or their initials. */
export function RewardAvatar({ initials, icon, frame, className, style }: { initials: string; icon: string | null; frame: string | null; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cn("reward-avatar size-8 shrink-0", frame, className)} style={style}>
      {icon && ICON_STYLES[icon] ? (
        <IconTile id={icon} />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">{initials}</span>
      )}
    </span>
  );
}

/** Level ring: a gradient arc that draws itself, with tick marks. */
export function LevelRing({ level, progress, size = 64, stroke = 6, children }: { level: number; progress: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0.025, Math.min(1, progress));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <defs>
          <linearGradient id={`lr-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#38bdf8" />
            <stop offset="0.5" stopColor="#6366f1" />
            <stop offset="1" stopColor="#d946ef" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#lr-${size})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="absolute flex flex-col items-center justify-center text-center leading-none">
        {children ?? (
          <>
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-foreground-subtle">Level</span>
            <span className="mt-0.5 font-bold tabular-nums tracking-tight text-foreground" style={{ fontSize: size * 0.32 }}>{level}</span>
          </>
        )}
      </span>
    </span>
  );
}
