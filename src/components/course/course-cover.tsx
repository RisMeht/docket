"use client";

import { useId, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * A class's cover art, drawn from its id and color so every class gets its
 * own: a lit colour field, a few soft light pools, and topographic contour
 * lines that slowly breathe. Pure SVG, no blur filters.
 */
export function CourseCover({ seed, color, className }: { seed: string; color: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const art = useMemo(() => {
    const r = seeded(seed);
    const cx = 620 + r() * 300;
    const cy = 40 + r() * 140;
    const phases = [r() * 6.28, r() * 6.28, r() * 6.28];
    const lines: string[] = [];
    for (let k = 0; k < 16; k++) {
      const base = 40 + k * 34;
      let d = "";
      for (let s = 0; s <= 96; s++) {
        const t = (s / 96) * Math.PI * 2;
        const wob = 1 + 0.16 * Math.sin(3 * t + phases[0] + k * 0.18) + 0.09 * Math.sin(5 * t + phases[1]) + 0.05 * Math.sin(8 * t + phases[2] - k * 0.1);
        const x = cx + Math.cos(t) * base * wob * 1.5;
        const y = cy + Math.sin(t) * base * wob * 0.8;
        d += `${s ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      lines.push(d + "Z");
    }
    const pools = Array.from({ length: 3 }, (_, i) => ({ x: 120 + r() * 760, y: r() * 220, rr: 140 + r() * 160, light: i !== 1 }));
    return { lines, pools };
  }, [seed]);

  return (
    <svg viewBox="0 0 1000 220" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-base`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`color-mix(in srgb, ${color} 62%, white)`} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${color} 70%, black)`} />
        </linearGradient>
        {art.pools.map((p, i) => (
          <radialGradient key={i} id={`${id}-pool${i}`}>
            <stop offset="0" stopColor={p.light ? "white" : `color-mix(in srgb, ${color} 55%, black)`} stopOpacity={p.light ? 0.38 : 0.45} />
            <stop offset="1" stopColor={p.light ? "white" : "black"} stopOpacity="0" />
          </radialGradient>
        ))}
        <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="white" fillOpacity="0.16" />
        </pattern>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.35" stopColor="white" stopOpacity="0.5" />
          <stop offset="1" stopColor="white" stopOpacity="1" />
        </linearGradient>
        <mask id={`${id}-m`}>
          <rect width="1000" height="220" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <rect width="1000" height="220" fill={`url(#${id}-base)`} />
      {art.pools.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.rr} fill={`url(#${id}-pool${i})`} />
      ))}
      <rect width="1000" height="220" fill={`url(#${id}-dots)`} mask={`url(#${id}-m)`} />
      <motion.g
        mask={`url(#${id}-m)`}
        initial={false}
        animate={reduce ? undefined : { scale: [1, 1.035, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "75% 40%", transformBox: "view-box" }}
      >
        {art.lines.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="white" strokeOpacity={i % 4 === 0 ? 0.34 : 0.16} strokeWidth={i % 4 === 0 ? 1.4 : 1} />
        ))}
      </motion.g>
    </svg>
  );
}

/** Apple-Activity-style ring: how much of the class's work is behind you. */
export function ProgressRing({ value, color, size = 92, children }: { value: number; color: string; size?: number; children?: React.ReactNode }) {
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">{children}</div>
    </div>
  );
}

/** "Intro to Computer Science" → "CS", "CS 101" → "CS". */
export function courseGlyph(code: string | null, name: string) {
  const fromCode = code?.match(/[A-Za-z]{2,4}/)?.[0];
  if (fromCode) return fromCode.slice(0, 4).toUpperCase();
  const words = name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(to|of|and|the|in|for|a|an)$/i.test(w));
  return (words.slice(0, 2).map((w) => w[0]).join("") || name.slice(0, 2)).toUpperCase();
}
