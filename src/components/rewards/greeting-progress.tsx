"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/**
 * Top right of the greeting: the streak flame and number, your title, and a
 * small XP line. When something is finished the XP number counts up and a
 * little "+10" rises beside it; that's the whole celebration.
 */
export function GreetingProgress({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { progress: p, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  const [gains, setGains] = useState<{ id: number; xp: number }[]>([]);

  useEffect(() => {
    let n = 0;
    const on = (e: Event) => {
      const xp = (e as CustomEvent<{ xp: number }>).detail?.xp ?? 0;
      if (xp <= 0) return;
      const id = ++n + Date.now();
      setGains((g) => [...g.slice(-2), { id, xp }]);
      setTimeout(() => setGains((g) => g.filter((x) => x.id !== id)), 2200);
    };
    window.addEventListener("docket:xp", on);
    return () => window.removeEventListener("docket:xp", on);
  }, []);

  if (shared || !enabled || !widgets.progress || !p || !state) return null;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  const into = p.earned - p.levelFrom;
  const span = p.levelTo - p.levelFrom;

  if (compact)
    // One quiet line: the flame and streak, then the title and level.
    return (
      <Link
        href="/rewards"
        data-tour="rewards"
        aria-label={`${p.streak} day streak, ${p.levelTitle}, level ${p.level}. Open Rewards`}
        title={p.streak === 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep your streak" : `${p.streak} day streak`}
        className={cn("glass-control flex h-9 items-center gap-1.5 rounded-full pl-2.5 pr-3.5 text-[13px]", className)}
      >
        <Flame state={flame} className="h-5 w-4" />
        <span className={cn("font-semibold tabular-nums", p.streak > 0 ? "text-[#c2410c] dark:text-orange-300" : "text-foreground-subtle")}>
          <AnimatedNumber value={p.streak} />
        </span>
        <span aria-hidden className="mx-0.5 h-3.5 w-px bg-border-strong" />
        <span className="font-medium text-foreground-muted">
          {p.levelTitle} · L{p.level}
        </span>
      </Link>
    );

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      aria-label={`${p.streak} day streak, ${p.levelTitle}, level ${p.level}. Open Rewards`}
      title={p.streak === 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep your streak" : `${p.streak} day streak`}
      className={cn("group flex flex-col items-end rounded-2xl px-2 py-1 transition-[transform,background-color] duration-200 hover:bg-overlay-hover/70 active:scale-[0.97]", className)}
    >
      <span className="flex items-center gap-1">
        <motion.span initial={{ scale: 0.6, opacity: 0, y: 4 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 320, damping: 18, delay: 0.1 }}>
          <Flame state={flame} className="h-8 w-[25px] sm:h-11 sm:w-[35px]" />
        </motion.span>
        <span className={cn("text-[24px] font-semibold leading-none tabular-nums tracking-[-0.025em] sm:text-[32px]", p.streak > 0 ? "text-[#c2410c] dark:text-orange-300" : "text-foreground-subtle")}>
          <AnimatedNumber value={p.streak} />
        </span>
      </span>

      <span className="mt-1 hidden items-baseline gap-1.5 sm:flex">
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-foreground">{p.levelTitle}</span>
        <span className="text-[12px] font-semibold text-foreground-subtle">Level {p.level}</span>
      </span>

      <span className="relative mt-1 flex items-center gap-2 max-sm:hidden">
        <span className="hidden h-1 w-14 overflow-hidden rounded-full bg-black/[0.08] sm:block dark:bg-white/15">
          <motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: `${Math.max(6, (into / span) * 100)}%` }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
        </span>
        <span className="text-[12px] font-semibold tabular-nums text-foreground-muted sm:text-[13px]">
          <AnimatedNumber value={into} /> <span className="text-foreground-subtle">/ {span} XP</span>
        </span>
        <span className="pointer-events-none absolute right-full top-1/2 -translate-y-1/2 pr-2 max-sm:hidden">
          <AnimatePresence>
            {gains.map((g) => (
              <motion.span
                key={g.id}
                initial={{ opacity: 0, x: 8, scale: 0.9 }}
                animate={{ opacity: [0, 1, 1, 0], x: [8, 0, 0, -6], scale: 1 }}
                transition={{ duration: 1.9, times: [0, 0.15, 0.7, 1], ease: "easeOut" }}
                className="absolute right-0 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-accent text-accent-foreground px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white shadow-sm"
              >
                +{g.xp}
              </motion.span>
            ))}
          </AnimatePresence>
        </span>
      </span>
    </Link>
  );
}
