"use client";

import { PETS } from "@/lib/rewards/catalog";
import type { Mood, Stage } from "@/lib/rewards/pets";
import { cn } from "@/lib/utils";
import { Fluent, PET_ART } from "@/components/rewards/fluent";

/*
 * A companion, drawn in one small SVG: species shape, colors, how grown it
 * is and how it feels. Bobs gently (still with reduced motion or calm mode).
 */
export function Pet({ id, stage = "grown", mood = "happy", crown = false, className }: { id: string; stage?: Stage; mood?: Mood; crown?: boolean; className?: string }) {
  const p = PETS[id];
  if (!p) return null;
  const art = PET_ART[id];
  if (art) {
    // Fluent 3D animal; an egg until it hatches, small while young, gray and
    // still when your streak is out, dozing when it's at risk.
    const scale = stage === "baby" ? 0.66 : stage === "kid" ? 0.83 : 1;
    const filter = [art.filter, mood === "sad" ? "grayscale(0.85) brightness(0.95)" : ""].filter(Boolean).join(" ") || undefined;
    return (
      <span className={cn("relative inline-grid place-items-center", mood !== "sad" && "pet-wobble", className)} role="img" aria-label={`${p.species}, ${stage === "egg" ? "an egg" : stage}, ${mood}`}>
        {stage === "egg" ? <Fluent name="egg" className="size-[78%]" /> : <Fluent name={art.art} className="size-full" style={{ transform: `scale(${scale})`, transformOrigin: "50% 90%", filter }} />}
        {crown && stage !== "egg" && <Fluent name="crown" className="absolute -top-[8%] left-1/2 size-[34%] -translate-x-1/2" />}
        {mood === "sleepy" && stage !== "egg" && <span aria-hidden className="absolute right-[4%] top-[4%] text-[clamp(10px,18%,22px)] font-bold text-foreground-muted">z</span>}
      </span>
    );
  }
  if (stage === "egg") {
    return (
      <svg viewBox="0 0 100 100" className={cn("pet-wobble", className)} role="img" aria-label="An egg, about to hatch">
        <ellipse cx="50" cy="92" rx="24" ry="4" fill="rgba(0,0,0,0.12)" />
        <path d="M50 12c17 0 30 26 30 46 0 18-13 32-30 32S20 76 20 58c0-20 13-46 30-46z" fill={p.belly} stroke={p.accent} strokeWidth="2.5" />
        <circle cx="40" cy="44" r="5" fill={p.body} />
        <circle cx="60" cy="60" r="7" fill={p.body} />
        <circle cx="44" cy="72" r="4" fill={p.body} />
        <path d="M34 50l6 5 6-6 6 6 6-5" fill="none" stroke={p.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity={0.5} />
      </svg>
    );
  }
  const scale = stage === "baby" ? 0.72 : stage === "kid" ? 0.86 : 1;
  const s = p.species;
  const eyes =
    mood === "happy" ? (
      <g stroke="#1f2937" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M37 54q4-5 8 0" />
        <path d="M55 54q4-5 8 0" />
      </g>
    ) : mood === "sleepy" ? (
      <g stroke="#1f2937" strokeWidth="3" strokeLinecap="round">
        <path d="M37 55h8" />
        <path d="M55 55h8" />
      </g>
    ) : (
      <g fill="#1f2937">
        <circle cx="41" cy="54" r="3" />
        <circle cx="59" cy="54" r="3" />
        <path d="M63 59q2 4 0 6q-2-2 0-6z" fill="#60a5fa" />
      </g>
    );
  const mouth = mood === "happy" ? <path d="M46 63q4 4 8 0" stroke="#1f2937" strokeWidth="2.5" fill="none" strokeLinecap="round" /> : mood === "sleepy" ? <circle cx="50" cy="64" r="2" fill="#1f2937" /> : <path d="M46 66q4-3 8 0" stroke="#1f2937" strokeWidth="2.5" fill="none" strokeLinecap="round" />;

  return (
    <svg viewBox="0 0 100 100" className={cn(mood === "happy" ? "pet-bob" : "pet-still", className)} role="img" aria-label={`${s}, ${mood}`}>
      <ellipse cx="50" cy="93" rx={26 * scale} ry="4" fill="rgba(0,0,0,0.12)" />
      <g transform={`translate(50 92) scale(${scale}) translate(-50 -92)`}>
        {/* Behind the body */}
        {s === "fox" && <path d="M74 78c14-4 20-20 12-30-2 10-8 16-16 18z" fill={p.body} stroke={p.accent} strokeWidth="2" />}
        {s === "fox" && <path d="M86 50c-2 4-5 7-8 9" stroke={p.belly} strokeWidth="5" strokeLinecap="round" />}
        {s === "dragon" && stage === "grown" && (
          <g fill={p.accent} opacity={0.85}>
            <path d="M24 56L4 38l6 22z" />
            <path d="M76 56l20-18-6 22z" />
          </g>
        )}
        {/* Body */}
        {s === "mochi" ? (
          <path d="M18 80c0-26 14-46 32-46s32 20 32 46c0 6-6 10-32 10S18 86 18 80z" fill={p.body} stroke={p.accent} strokeWidth="2" />
        ) : s === "sprout" ? (
          <>
            <path d="M28 88h44l-5-18H33z" fill="#c2410c" opacity={0.85} />
            <circle cx="50" cy="56" r="24" fill={p.body} stroke={p.accent} strokeWidth="2" />
          </>
        ) : (
          <ellipse cx="50" cy="62" rx="28" ry="27" fill={p.body} stroke={p.accent} strokeWidth="2" />
        )}
        {/* Belly */}
        {s !== "sprout" && <ellipse cx="50" cy={s === "mochi" ? 74 : 72} rx={s === "owl" ? 16 : 14} ry={s === "mochi" ? 9 : 12} fill={p.belly} />}
        {s === "owl" && <path d="M44 70q6 4 12 0M44 76q6 4 12 0" stroke={p.accent} strokeWidth="1.5" fill="none" opacity={0.5} />}
        {/* Ears, tufts, horns, leaves */}
        {s === "fox" && (
          <g fill={p.body} stroke={p.accent} strokeWidth="2" strokeLinejoin="round">
            <path d="M28 44l4-20 14 12z" />
            <path d="M72 44l-4-20-14 12z" />
          </g>
        )}
        {s === "owl" && (
          <g fill={p.accent}>
            <path d="M26 42l2-14 10 8z" />
            <path d="M74 42l-2-14-10 8z" />
          </g>
        )}
        {s === "dragon" && (
          <g fill={p.belly} stroke={p.accent} strokeWidth="1.5">
            <path d="M36 38l2-12 6 9z" />
            <path d="M64 38l-2-12-6 9z" />
          </g>
        )}
        {s === "sprout" && (
          <g fill={p.accent}>
            <path d="M50 33c-2-10-10-14-18-12 2 8 10 13 18 12z" />
            {stage !== "baby" && <path d="M50 33c2-10 10-14 18-12-2 8-10 13-18 12z" />}
            {stage === "grown" && <circle cx="50" cy="22" r="5" fill="#f472b6" />}
          </g>
        )}
        {/* Face */}
        {s === "owl" && (
          <g>
            <circle cx="41" cy="54" r="9" fill="#fff" />
            <circle cx="59" cy="54" r="9" fill="#fff" />
            <path d="M47 60l3 5 3-5z" fill="#f59e0b" />
          </g>
        )}
        {eyes}
        {s !== "owl" && mouth}
        <circle cx="34" cy="62" r="4" fill="#f472b6" opacity={0.45} />
        <circle cx="66" cy="62" r="4" fill="#f472b6" opacity={0.45} />
        {crown && <path d="M38 32l4-10 8 7 8-7 4 10z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />}
      </g>
    </svg>
  );
}
