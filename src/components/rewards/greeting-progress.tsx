"use client";

import Link from "next/link";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Flame, Gem } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/** One ring of the set: a track and a gradient arc that draws itself. */
function Ring({ r, stroke, value, from, to, id, delay }: { r: number; stroke: number; value: number; from: string; to: string; id: string; delay: number }) {
  const c = 2 * Math.PI * r;
  const v = Math.max(0.018, Math.min(1, value));
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r={r} fill="none" stroke={from} strokeOpacity="0.16" strokeWidth={stroke} />
      <motion.circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - v) }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay }}
      />
    </>
  );
}

/**
 * The greeting card's other half: three rings (level, today's quests, this
 * week) with the streak flame at their center, and the numbers beside them.
 * It is part of the heading, not a widget under it.
 */
export function GreetingProgress({ className }: { className?: string }) {
  const { progress: p, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  if (shared || !enabled || !widgets.progress || !p || !state) return null;
  const compact = state.prefs.widget === "compact";
  const questsDone = p.quests.filter((q) => q.done).length;
  const questProgress = p.quests.reduce((n, q) => n + q.progress, 0) / 3;
  const weekStart = DateTime.fromISO(p.today).startOf("week").toISODate()!;
  const weekDays = p.activeDays.filter((d) => d >= weekStart).length;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  const size = compact ? 76 : 112;

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      aria-label={`Level ${p.level}, ${p.streak} day streak. Open Rewards`}
      className={cn("group relative flex shrink-0 items-center gap-4 rounded-[26px] p-2 pr-3 transition-[transform,background-color] duration-300 hover:bg-overlay-hover/60 active:scale-[0.98]", className)}
    >
      <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="-rotate-90 overflow-visible" width={size} height={size}>
          <Ring id="gp-lvl" r={52} stroke={9} value={p.levelProgress} from="#38bdf8" to="#a855f7" delay={0.1} />
          <Ring id="gp-q" r={39} stroke={9} value={questProgress} from="#34d399" to="#059669" delay={0.25} />
          <Ring id="gp-w" r={26} stroke={9} value={weekDays / 5} from="#fbbf24" to="#f97316" delay={0.4} />
        </svg>
        <span className="absolute grid place-items-center">
          <Flame state={flame} className={compact ? "h-6 w-[18px]" : "h-9 w-7"} />
        </span>
      </span>

      {!compact && (
        <span className="grid gap-2.5 text-left">
          <span className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">Level {p.level}</span>
            <span className="block text-[17px] font-semibold leading-tight tracking-[-0.02em] text-foreground">{p.levelTitle}</span>
          </span>
          <span className="grid gap-1 text-[12.5px] font-semibold tabular-nums">
            <span className="flex items-center gap-2 text-foreground-muted">
              <span className="size-2 rounded-full bg-gradient-to-br from-sky-400 to-fuchsia-500" />
              <Gem className="size-3.5" />
              <span><AnimatedNumber value={p.earned - p.levelFrom} /> / {p.levelTo - p.levelFrom} XP</span>
            </span>
            <span className="flex items-center gap-2 text-foreground-muted">
              <span className="size-2 rounded-full bg-emerald-500" />
              {questsDone} of 3 quests
            </span>
            <span className={cn("flex items-center gap-2", p.streak > 0 ? "text-[#ea580c]" : "text-foreground-muted")}>
              <span className="size-2 rounded-full bg-orange-400" />
              {p.streak} day streak{p.streakAtRisk ? ", finish one thing" : ""}
            </span>
          </span>
        </span>
      )}
      {compact && (
        <span className="text-left">
          <span className="block text-[20px] font-bold leading-none tabular-nums tracking-tight text-foreground">{p.streak}</span>
          <span className="block text-[11px] font-semibold text-foreground-subtle">L{p.level}</span>
        </span>
      )}
    </Link>
  );
}
