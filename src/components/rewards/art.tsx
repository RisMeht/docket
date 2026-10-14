"use client";

import { useId, type ReactNode } from "react";
import { Check, CheckCheck, Clock, Flame as FlameIcon, GraduationCap, ListChecks, Orbit, RotateCcw, Send, Sparkles, Star, Sunrise, Target, Zap } from "@/components/icons";
import { cn } from "@/lib/utils";

/* Rewards artwork: drawn once, used everywhere (strip, hero, shop, chips,
   tutorial). All gradients are per-instance (useId) so several can share a
   page, and the only idle animation is one CSS keyframe on the flame. */

// ------------------------------------------------------------- flame
export type FlameState = "lit" | "risk" | "out";

export function Flame({ state = "lit", className }: { state?: FlameState; className?: string }) {
  const id = useId().replace(/:/g, "");
  // A bought skin sets --fl-* on <html> (xp-watcher); only a lit flame wears it.
  const skin = state === "lit";
  const c = state === "out" ? "#e2e8f0" : state === "risk" ? "#fde68a" : skin ? "var(--fl-c, #fef08a)" : "#fde68a";
  const b = state === "out" ? "#94a3b8" : state === "risk" ? "#f97316" : "var(--fl-b, #f97316)";
  const a = state === "out" ? "#cbd5e1" : state === "risk" ? "#fbbf24" : "var(--fl-a, #fde047)";
  const end = state === "out" ? "#94a3b8" : state === "risk" ? "#dc2626" : "var(--fl-end, #dc2626)";
  return (
    <svg viewBox="0 0 32 40" className={cn("overflow-visible", state === "risk" && "flame-risk", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}o`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0" style={{ stopColor: c }} />
          <stop offset="0.5" style={{ stopColor: b }} />
          <stop offset="1" style={{ stopColor: end }} />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#fff7ed" />
          <stop offset="1" style={{ stopColor: a }} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" style={{ stopColor: b }} stopOpacity={state === "out" ? 0 : 0.4} />
          <stop offset="1" style={{ stopColor: b }} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="16" cy="26" rx="15" ry="15" fill={`url(#${id}g)`} />
      <path d="M16.2 1.5c1.2 6.6 9.3 10.2 9.3 19.6a9.5 9.5 0 0 1-19 0c0-4.7 2.4-7.4 4.3-9.6.6 3.3 2.2 4.8 3.6 5-.7-5.7.4-11.6 1.8-15z" fill={`url(#${id}o)`} />
      <path d="M16 17.2c.8 3.6 5.2 5.6 5.2 10.4a5.2 5.2 0 0 1-10.4 0c0-2.6 1.3-4.2 2.4-5.5.4 1.7 1.2 2.5 2 2.7-.3-2.9 0-5.1.8-7.6z" fill={`url(#${id}i)`} />
    </svg>
  );
}

// ------------------------------------------------------------- gem
export function Gem({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 24 24" className={cn("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="0.55" stopColor="#6366f1" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path d="M7 3h10l5 6.2L12 21.5 2 9.2z" fill={`url(#${id})`} />
      <path d="M2 9.2h20M7 3l-1.6 6.2L12 21.5M17 3l1.6 6.2L12 21.5M7 3l5 6.2L17 3" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M7 3h5L9.4 9.2H5.4z" fill="#fff" fillOpacity="0.38" />
    </svg>
  );
}

// ------------------------------------------------------------- freeze crystal
export function Crystal({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 24 24" className={cn("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#e0f2fe" />
          <stop offset="0.5" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <path d="M12 1.5 20 7v10l-8 5.5L4 17V7z" fill={`url(#${id})`} />
      <path d="M12 1.5v21M4 7l16 10M20 7 4 17" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" />
      <path d="M12 1.5 20 7l-8 5-8-5z" fill="#fff" fillOpacity="0.28" />
    </svg>
  );
}

// ------------------------------------------------------------- medals
export type Tier = "bronze" | "silver" | "gold" | "diamond";
const TIER: Record<Tier, { a: string; b: string; rim: string; glow: string }> = {
  bronze: { a: "#fdba74", b: "#c2410c", rim: "#fed7aa", glow: "rgba(234,88,12,0.35)" },
  silver: { a: "#e2e8f0", b: "#64748b", rim: "#f8fafc", glow: "rgba(100,116,139,0.35)" },
  gold: { a: "#fde68a", b: "#d97706", rim: "#fffbeb", glow: "rgba(245,158,11,0.45)" },
  diamond: { a: "#a5f3fc", b: "#6366f1", rim: "#eef2ff", glow: "rgba(99,102,241,0.5)" },
};

export const tierFor = (bonus: number): Tier => (bonus <= 15 ? "bronze" : bonus <= 50 ? "silver" : bonus <= 150 ? "gold" : "diamond");

const GLYPH: Record<string, typeof Star> = {
  first: Check,
  "first-task": ListChecks,
  "first-turnin": Send,
  "early-10": Sunrise,
  "perfect-5": CheckCheck,
  "perfect-20": CheckCheck,
  "clean-week": Sparkles,
  comeback: RotateCcw,
  "focus-10h": Clock,
  "tasks-25": ListChecks,
  "turnin-10": Send,
  "level-5": GraduationCap,
  "level-10": GraduationCap,
  "level-20": GraduationCap,
  "done-10": Target,
  "done-50": Zap,
  "done-100": Star,
  "done-250": Sparkles,
  "done-500": Orbit,
};
function glyphOf(id: string, px: number) {
  const Icon = GLYPH[id] ?? (id.startsWith("streak") ? FlameIcon : id.startsWith("done") ? Target : Star);
  return <Icon weight="bold" style={{ width: px, height: px }} />;
}

/** A hexagonal medal. Locked ones are frosted with a progress arc. */
export function Medal({ id, tier, earned, progress = 0, size = 64, children, className }: { id: string; tier: Tier; earned: boolean; progress?: number; size?: number; children?: ReactNode; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const t = TIER[tier];
  const hex = "M32 3.5 56 17.5v29L32 60.5 8 46.5v-29z";
  const circ = 2 * Math.PI * 29;
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", earned && "medal-earned", className)} style={{ width: size, height: size, filter: earned ? `drop-shadow(0 6px 10px ${t.glow})` : undefined }}>
      <svg viewBox="0 0 64 64" className="size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`${uid}f`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor={earned ? t.a : "var(--overlay-hover-strong)"} />
            <stop offset="1" stopColor={earned ? t.b : "var(--overlay-hover)"} />
          </linearGradient>
          <clipPath id={`${uid}c`}>
            <path d={hex} />
          </clipPath>
        </defs>
        <path d={hex} fill={`url(#${uid}f)`} />
        {earned && (
          <>
            <path d={hex} fill="none" stroke={t.rim} strokeOpacity="0.9" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M32 9 51 20.2v23.6L32 55 13 43.8V20.2z" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeLinejoin="round" />
            <g clipPath={`url(#${uid}c)`}>
              <rect className="medal-shine" x="-30" y="-10" width="22" height="90" fill="#fff" opacity="0.5" transform="skewX(-20)" />
              <ellipse cx="24" cy="14" rx="26" ry="14" fill="#fff" opacity="0.2" />
            </g>
          </>
        )}
        {!earned && <path d={hex} fill="none" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinejoin="round" strokeDasharray="3 4" />}
        {!earned && progress > 0 && (
          <circle cx="32" cy="32" r="29" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(1, progress))} transform="rotate(-90 32 32)" opacity="0.9" />
        )}
      </svg>
      <span className={cn("absolute", earned ? "text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" : "text-foreground-subtle")}>
        {children ?? glyphOf(id, size * 0.4)}
      </span>
    </span>
  );
}

// ------------------------------------------------------------- level shield
export function LevelShield({ level, size = 56, className }: { level: number; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 56" className="size-full overflow-visible drop-shadow-[0_6px_10px_rgba(99,102,241,0.4)]" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#60a5fa" />
            <stop offset="0.55" stopColor="#6366f1" />
            <stop offset="1" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <path d="M24 2 44 9v18c0 13-9 22-20 27C13 49 4 40 4 27V9z" fill={`url(#${id})`} />
        <path d="M24 2 44 9v18c0 13-9 22-20 27C13 49 4 40 4 27V9z" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.6" />
        <path d="M24 7 39.5 12.5V27c0 10-7 17.5-15.500 21.5" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="1" />
      </svg>
      <span className="absolute -mt-0.5 text-center font-bold tabular-nums leading-none text-white" style={{ fontSize: size * 0.4 }}>
        {level}
      </span>
    </span>
  );
}

/** The currency chip: gem + number. */
export function GemAmount({ n, className, size = "md" }: { n: number | string; className?: string; size?: "sm" | "md" | "lg" }) {
  const g = size === "sm" ? "size-3.5" : size === "lg" ? "size-6" : "size-4";
  const t = size === "sm" ? "text-[12px]" : size === "lg" ? "text-[22px]" : "text-[13.5px]";
  return (
    <span className={cn("inline-flex items-center gap-1 font-bold tabular-nums", t, className)}>
      <Gem className={g} />
      {n}
    </span>
  );
}

/** A league emblem: a faceted gem-shield in the tier's colors. */
export function LeagueBadge({ from, to, size = 64, className }: { from: string; to: string; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 56" width={size} height={(size * 56) / 48} className={cn("overflow-visible", className)} style={{ filter: `drop-shadow(0 8px 12px ${to}55)` }} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <path d="M24 2 44 10v17c0 13-9 21-20 27C13 48 4 40 4 27V10z" fill={`url(#${id})`} />
      <path d="M24 2 44 10 24 27 4 10z" fill="#fff" fillOpacity="0.32" />
      <path d="M24 27 44 10v17c0 13-9 21-20 27z" fill="#000" fillOpacity="0.14" />
      <path d="M24 2 44 10v17c0 13-9 21-20 27C13 48 4 40 4 27V10z" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M4 10 24 27 44 10M24 27v27" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.9" />
    </svg>
  );
}
