"use client";
import { HolidayGlyph, HOLIDAY_ARTS } from "@/components/rewards/holiday-art";
import type { HolidayArt } from "@/lib/rewards/catalog";
import { CALM_EASE } from "@/lib/motion";

import { motion } from "framer-motion";
import { Crown, Flame, Flower2, GraduationCap, Lightbulb, Moon, Orbit, Sparkles, Sun, Target, Trees, Waves, Zap, Star, Heart, Palette, Footprints, Flag, Camera, Pin, Palmtree, PenLine, Clock, Users, BookOpen, FlaskConical, Plane, Mic, Sparkle } from "@/components/icons";
import { ICON_STYLES } from "@/lib/rewards/catalog";
import { Crystal, Flame as FlameArt, Gem } from "@/components/rewards/art";
import { cn } from "@/lib/utils";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { MonoPic } from "@/components/rewards/mono-pic";
import { Fluent, ICON_ART } from "@/components/rewards/fluent";
import type { AvatarConfig } from "@/lib/rewards/avatar";

const GLYPHS = { Crown, Sparkles, Flame, Zap, Moon, Sun, Trees, Waves, Flower2, Orbit, Target, Lightbulb, GraduationCap, Star, Heart, Palette, Footprints, Flag, Camera, Pin, Palmtree, PenLine, Clock, Users, BookOpen, FlaskConical, Plane, Mic, Sparkle } as const;

/** A profile icon tile: gradient disc with its glyph. */
export function IconTile({ id, className }: { id: string; className?: string }) {
  const style = ICON_STYLES[id];
  if (!style) return null;
  const Glyph = GLYPHS[style.glyph as keyof typeof GLYPHS];
  return (
    <span className={cn("relative flex size-full items-center justify-center overflow-hidden rounded-full text-white", className)} style={{ background: `linear-gradient(145deg, ${style.from}, ${style.to})` }}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent" />
      {ICON_ART[id] ? (
        <Fluent name={ICON_ART[id]} className="relative size-[66%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]" />
      ) : style.art && HOLIDAY_ARTS.has(style.art) ? (
        <HolidayGlyph art={style.art as HolidayArt} className="relative size-[78%]" />
      ) : style.art && ["book", "botanical", "aperture", "lantern"].includes(style.art) ? (
        <svg viewBox="0 0 64 64" fill="none" className="relative size-[72%]" aria-hidden="true">
          {style.art === "book" ? <><path d="M8 15Q20 11 32 19Q44 11 56 15V49Q44 45 32 53Q20 45 8 49Z" fill="#ece4d3"/><path d="M32 19V53M13 22Q22 20 28 24M13 29Q22 27 28 31M13 36Q22 34 28 38M37 24Q44 20 51 22M37 31Q44 27 51 29" stroke="#9f937d" strokeWidth="1.5"/><path d="M43 15V34L47 31 51 34V15" fill="#bda16f"/></> : style.art === "botanical" ? <><path d="M31 54Q27 31 37 10" stroke="#e7e9d9" strokeWidth="2"/><path d="M32 44Q11 45 12 29Q29 27 32 44M32 34Q50 36 53 20Q37 17 32 34M34 24Q18 25 22 10Q35 9 34 24" fill="#e2e7d4"/><path d="M16 32 30 42M37 31 48 23M26 14 33 23" stroke="#92ad98"/></> : style.art === "aperture" ? <><circle cx="32" cy="32" r="24" fill="#dbe0e7"/><circle cx="32" cy="32" r="21" stroke="#6e7c92"/><g stroke="#52647c" strokeWidth="5">{[0,60,120,180,240,300].map(a=><path key={a} d="M30 12 22 31 35 31" transform={`rotate(${a} 32 32)`}/>)}</g><circle cx="32" cy="32" r="7" fill="#26384b"/></> : <><path d="M23 15V12A9 9 0 0 1 41 12V15" stroke="#e6cda2" strokeWidth="2"/><path d="M18 20H46L43 49H21Z" fill="#efddbb" fillOpacity=".55"/><path d="M16 19H48M19 50H45M23 20 25 48M41 20 39 48" stroke="#ead4af" strokeWidth="3" strokeLinecap="round"/><path d="M32 28Q23 39 32 43Q41 39 32 28" fill="#fff0c8"/></>}
        </svg>
      ) : style.art === "compass" || style.art === "peak" || style.art === "satellite" ? (
        <svg viewBox="0 0 64 64" fill="none" className="relative size-[72%]" aria-hidden="true">
          {style.art === "compass" ? <><circle cx="32" cy="32" r="23" stroke="white" strokeOpacity=".4" /><path d="M32 9 38 26 55 32 38 38 32 55 26 38 9 32 26 26Z" fill="#f5ecdc"/><path d="M32 9 32 32 55 32 38 26Z" fill="#8c7552"/><circle cx="32" cy="32" r="4" fill="#4c554e"/></> : style.art === "peak" ? <><path d="M6 48 27 13 48 48Z" fill="#f6efe0"/><path d="M27 13 27 48 48 48Z" fill="#c4a487"/><path d="M22 48 41 24 58 48Z" fill="#e4ccb0"/><path d="M20 25 27 13 34 25 28 22 25 27Z" fill="white"/></> : <><circle cx="32" cy="32" r="15" fill="#deddeb"/><path d="M26 18A15 15 0 0 0 45 38 15 15 0 0 1 26 18" fill="#8b90ac"/><ellipse cx="32" cy="32" rx="27" ry="10" stroke="#e9cba0" strokeWidth="2" transform="rotate(-28 32 32)"/><circle cx="54" cy="18" r="3" fill="#fff0d6"/></>}
        </svg>
      ) : style.art === "gem" ? <Gem className="relative size-[58%]" /> : style.art === "crystal" ? <Crystal className="relative size-[58%]" /> : style.art === "flame" ? <FlameArt className="relative h-[62%] w-[46%]" /> : <Glyph className="relative size-[52%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" weight="bold" />}
    </span>
  );
}

/** The student's picture: their avatar (when they show it), else the
 * equipped icon, else their initials; with their frame around it. */
export function RewardAvatar({ initials, icon, frame, avatar, className, style }: { initials: string; icon: string | null; frame: string | null; avatar?: Partial<AvatarConfig> | null; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cn("reward-avatar size-8 shrink-0", frame, className)} style={style}>
      {avatar?.mono ? (
        <MonoPic color={avatar.mono} initials={initials} />
      ) : avatar ? (
        <AvatarArt config={avatar} round bust className="size-full rounded-full" />
      ) : icon && ICON_STYLES[icon] ? (
        <IconTile id={icon} />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">{initials}</span>
      )}
    </span>
  );
}

/** Level ring: an arc in the accent that draws itself. */
export function LevelRing({ level, progress, size = 64, stroke = 6, children }: { level: number; progress: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0.025, Math.min(1, progress));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ duration: 1.1, ease: CALM_EASE }}
        />
      </svg>
      <span className="absolute flex flex-col items-center justify-center text-center leading-none">
        {children ?? (
          <>
            <span className="text-[12px] font-semibold text-foreground-subtle">Level</span>
            <span className="mt-0.5 font-semibold tabular-nums tracking-tight text-foreground" style={{ fontSize: size * 0.32 }}>{level}</span>
          </>
        )}
      </span>
    </span>
  );
}
