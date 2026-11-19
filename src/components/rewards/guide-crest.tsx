"use client";

import { useId, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { DateTime } from "luxon";
import { TIER_LOOK } from "@/components/rewards/guide-mark";
import { TIERS, type GuideTier } from "@/lib/guide-tiers";
import { cn } from "@/lib/utils";

/* Each tier's crest: a hexagon for Rising, a medallion for Guides and a
   shield for OGs, with a light that sweeps across it now and then. */

const SHAPE: Record<GuideTier, string> = {
  rising: "M32 3 L57 17.5 V46.5 L32 61 L7 46.5 V17.5 Z",
  guide: "M32 3 A29 29 0 1 1 31.99 3 Z",
  og: "M32 3 L57 11 V30 C57 45 46 56 32 61 C18 56 7 45 7 30 V11 Z",
};

export const CREST_COLORS: Record<GuideTier, { from: string; mid: string; to: string; rim: string }> = {
  rising: { from: "#bae6fd", mid: "#38bdf8", to: "#075985", rim: "#e0f2fe" },
  guide: { from: "#fde68a", mid: "#f59e0b", to: "#78350f", rim: "#fef3c7" },
  og: { from: "#c4b5fd", mid: "#7c3aed", to: "#1e0b3b", rim: "#fbbf24" },
};

export function GuideCrest({ tier, size = 64, className, still }: { tier: GuideTier; size?: number; className?: string; still?: boolean }) {
  const id = useId().replace(/:/g, "");
  const c = CREST_COLORS[tier];
  const { Icon } = TIER_LOOK[tier];
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} aria-label={TIERS[tier].name} role="img">
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0 overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`f${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c.from} />
            <stop offset="0.5" stopColor={c.mid} />
            <stop offset="1" stopColor={c.to} />
          </linearGradient>
          <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`c${id}`}>
            <path d={SHAPE[tier]} />
          </clipPath>
        </defs>
        <path d={SHAPE[tier]} fill={`url(#f${id})`} style={{ filter: `drop-shadow(0 ${size / 16}px ${size / 8}px ${c.mid}66)` }} />
        <g clipPath={`url(#c${id})`}>
          <path d={SHAPE[tier]} fill="none" stroke={c.rim} strokeOpacity="0.9" strokeWidth="5" />
          <ellipse cx="22" cy="12" rx="26" ry="12" fill="#fff" opacity="0.18" />
          {!still && <rect className="crest-sheen" x="-40" y="-10" width="24" height="90" fill={`url(#s${id})`} transform="rotate(20 32 32)" />}
        </g>
      </svg>
      <Icon className="relative text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" weight="bold" style={{ width: size * 0.42, height: size * 0.42 }} />
    </span>
  );
}

const CARD_BG: Record<GuideTier, string> = {
  rising: "linear-gradient(135deg, #082f49 0%, #0369a1 50%, #38bdf8 100%)",
  guide: "linear-gradient(135deg, #2a1203 0%, #92400e 48%, #f59e0b 100%)",
  og: "linear-gradient(135deg, #12052a 0%, #4c1d95 48%, #7c3aed 76%, #d97706 100%)",
};

/** The Guide Pass: a membership card that tilts and catches the light. */
export function GuidePass({ tier, name, memberNo, since, days, className }: { tier: GuideTier; name: string; memberNo: number; since: string; days: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const sx = useSpring(mx, { stiffness: 180, damping: 22 });
  const sy = useSpring(my, { stiffness: 180, damping: 22 });
  const rotY = useTransform(sx, [0, 1], [-9, 9]);
  const rotX = useTransform(sy, [0, 1], [7, -7]);
  const glareX = useTransform(sx, (v) => `${v * 100}%`);
  const glareY = useTransform(sy, (v) => `${v * 100}%`);
  const holoPos = useTransform(sx, (v) => `${v * 100}% 50%`);
  const glare = useTransform([glareX, glareY], ([x, y]) => `radial-gradient(circle at ${x} ${y}, rgba(255,255,255,0.28), transparent 45%)`);

  function move(e: React.PointerEvent) {
    if (reduce || e.pointerType !== "mouse") return;
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  }
  function leave() {
    mx.set(0.5);
    my.set(0.5);
  }

  return (
    <div className={cn("[perspective:1000px]", className)}>
      <motion.div
        ref={ref}
        onPointerMove={move}
        onPointerLeave={leave}
        style={{ rotateX: reduce ? 0 : rotX, rotateY: reduce ? 0 : rotY, background: CARD_BG[tier] }}
        className="guide-pass relative aspect-[1.586] w-full overflow-hidden rounded-[22px] p-5 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)] sm:p-6"
      >
        {/* Holo foil and the glare that follows the pointer. */}
        <motion.span aria-hidden className="guide-pass-holo pointer-events-none absolute inset-0" style={{ backgroundPosition: holoPos }} />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: glare }}
        />
        <span aria-hidden className="pointer-events-none absolute -bottom-16 -right-10 size-56 rounded-full border-[18px] border-white/[0.06]" />
        <div className="relative flex h-full flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-white/75">Docket</p>
              <p className="text-[19px] font-semibold tracking-tight sm:text-[21px]">{TIERS[tier].name}</p>
            </div>
            <GuideCrest tier={tier} size={52} />
          </div>
          <p className="mt-auto truncate text-[24px] font-semibold tracking-tight sm:text-[28px]">{name}</p>
          <div className="mt-2 flex items-end gap-5 text-[12px] text-white/75">
            <span>
              <b className="block font-mono text-[15px] font-semibold tabular-nums text-white">No. {String(Math.max(1, memberNo)).padStart(3, "0")}</b>
              Member
            </span>
            <span>
              <b className="block text-[15px] font-semibold text-white">{DateTime.fromISO(since).toFormat("LLL yyyy")}</b>
              Guide since
            </span>
            <span>
              <b className="block text-[15px] font-semibold tabular-nums text-white">{days}</b>
              Days on Docket
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
