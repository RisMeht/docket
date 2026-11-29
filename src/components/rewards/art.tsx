"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Check, CheckCheck, Clock, GraduationCap, ListChecks, Orbit, RotateCcw, Send, ShieldCheck, Crown, Star, Sunrise, Target, Zap } from "@/components/icons";
import { cn } from "@/lib/utils";
import { Fluent } from "@/components/rewards/fluent";

/* Rewards artwork: drawn once, used everywhere (strip, hero, shop, chips,
   tutorial). All gradients are per-instance (useId) so several can share a
   page, and the only idle animation is one CSS keyframe on the flame. */

// ------------------------------------------------------------- flame
export type FlameState = "lit" | "risk" | "out";

/** A CSS filter that turns the orange 3D fire into a flame skin's color
 * (read from --fl-b, which a bought skin sets on the page or a parent). */
function skinFilter(hex: string): string | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (Math.abs(h - 25) < 8 && sat > 0.8) return undefined; // the default orange
  return `hue-rotate(${Math.round(h - 25)}deg) saturate(${Math.max(0.12, Math.min(1.4, sat / 0.95)).toFixed(2)}) brightness(${Math.max(0.6, Math.min(1.3, 0.55 + l)).toFixed(2)})`;
}

export function Flame({ state = "lit", className }: { state?: FlameState; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Every render, read the skin color the page or a parent sets and tint the
  // image directly (no state, so no extra render).
  useLayoutEffect(() => {
    const el = ref.current;
    const img = el?.querySelector("img");
    if (!el || !img) return;
    img.style.filter = state === "out" ? "grayscale(1) brightness(1.1)" : state === "lit" ? (skinFilter(getComputedStyle(el).getPropertyValue("--fl-b")) ?? "") : "";
  });
  return (
    <span ref={ref} aria-hidden className={cn("inline-grid shrink-0 place-items-center", state === "risk" && "flame-risk", state === "out" && "opacity-60", className)}>
      <Fluent name="fire" className="size-full" />
    </span>
  );
}

// ------------------------------------------------------------- gem
export function Gem({ className }: { className?: string }) {
  return <Fluent name="gem-stone" className={cn("inline-block shrink-0", className)} />;
}

// ------------------------------------------------------------- freeze crystal
export function Crystal({ className }: { className?: string }) {
  return <Fluent name="ice" className={cn("inline-block shrink-0", className)} />;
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
  "clean-week": ShieldCheck,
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
  "done-250": Crown,
  "done-500": Orbit,
};
/** Each award's 3D object (Fluent Emoji). */
const BADGE_ART: Record<string, string> = {
  first: "party-popper", "first-task": "check-mark-button", "first-turnin": "outbox-tray", "early-10": "alarm-clock", "perfect-5": "star", "perfect-20": "glowing-star",
  "clean-week": "sparkles", comeback: "rocket", "focus-10h": "headphone", "tasks-25": "clipboard", "turnin-10": "inbox-tray", "level-5": "sports-medal", "level-10": "trophy", "level-20": "crown",
  "done-10": "running-shoe", "done-50": "high-voltage", "done-100": "bullseye", "done-250": "gem-stone", "done-500": "glowing-star",
};
function glyphOf(id: string, px: number) {
  const art = BADGE_ART[id] ?? (id.startsWith("streak") ? "fire" : id.startsWith("done") ? "bullseye" : null);
  if (art) return <Fluent name={art} style={{ width: px * 1.25, height: px * 1.25 }} />;
  const Icon = GLYPH[id] ?? Star;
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
      <span className={cn("absolute grid place-items-center", earned ? "text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.25)]" : "text-foreground-subtle opacity-55 grayscale")}>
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
      <svg viewBox="0 0 48 56" className="size-full overflow-visible drop-" aria-hidden>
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
      <span className="absolute -mt-0.5 text-center font-semibold tabular-nums leading-none text-white" style={{ fontSize: size * 0.4 }}>
        {level}
      </span>
    </span>
  );
}

/** The currency chip: gem + number. */
export function GemAmount({ n, className, size = "md" }: { n: number | string; className?: string; size?: "sm" | "md" | "lg" }) {
  const g = size === "sm" ? "size-3.5" : size === "lg" ? "size-6" : "size-4";
  const t = size === "sm" ? "text-[12px]" : size === "lg" ? "text-[24px]" : "text-[14px]";
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold tabular-nums", t, className)}>
      <Gem className={g} />
      {n}
    </span>
  );
}

/** A league emblem: a faceted gem-shield in the tier's colors. */
/** A league's badge: a 3D medal for Bronze, Silver and Gold, a 3D gem
 * tinted to the league's color above that (Fluent Emoji). */
const MEDAL_FOR: Record<string, string> = { "#c2410c": "3rd-place-medal", "#64748b": "2nd-place-medal", "#d97706": "1st-place-medal" };
export function LeagueBadge({ to, size = 64, className }: { from?: string; to: string; size?: number; className?: string }) {
  const medal = MEDAL_FOR[to];
  const tint = medal ? undefined : gemTint(to);
  return <Fluent name={medal ?? "gem-stone"} className={cn("shrink-0", className)} style={{ width: size, height: size, filter: [tint, `drop-shadow(0 8px 12px ${to}55)`].filter(Boolean).join(" ") }} />;
}
/** Tints the (blue) 3D gem to a league color. */
function gemTint(hex: string): string | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return `hue-rotate(${Math.round(h - 205)}deg) saturate(${Math.max(0.1, Math.min(1.5, sat)).toFixed(2)}) brightness(${Math.max(0.45, Math.min(1.2, 0.5 + l)).toFixed(2)})`;
}
