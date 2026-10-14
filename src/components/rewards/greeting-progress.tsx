"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/**
 * Top right of the greeting: the streak flame and number, and a very small
 * level line under it. Nothing else; XP is deliberately quiet.
 */
export function GreetingProgress({ className }: { className?: string }) {
  const { progress: p, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  if (shared || !enabled || !widgets.progress || !p || !state) return null;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  const into = p.earned - p.levelFrom;
  const span = p.levelTo - p.levelFrom;

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      aria-label={`${p.streak} day streak, level ${p.level}. Open Rewards`}
      title={p.streak === 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep your streak" : `${p.streak} day streak`}
      className={cn("group flex flex-col items-end gap-1 rounded-2xl px-2 py-1 transition-[transform,background-color] duration-200 hover:bg-overlay-hover/70 active:scale-[0.97]", className)}
    >
      <span className="flex items-center gap-1">
        <motion.span initial={{ scale: 0.6, opacity: 0, y: 4 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 320, damping: 18, delay: 0.1 }}>
          <Flame state={flame} className="h-8 w-[25px] sm:h-11 sm:w-[35px]" />
        </motion.span>
        <span className={cn("text-[24px] font-bold leading-none tabular-nums tracking-[-0.05em] sm:text-[34px]", p.streak > 0 ? "text-[#c2410c] dark:text-orange-300" : "text-foreground-subtle")}>
          <AnimatedNumber value={p.streak} />
        </span>
      </span>
      <span className="hidden items-center gap-1.5 text-[11px] font-semibold tabular-nums text-foreground-subtle sm:flex">
        Level {p.level}
        <span className="h-[3px] w-10 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/15">
          <span className="block h-full rounded-full bg-foreground/40 transition-[width] duration-700" style={{ width: `${Math.max(6, (into / span) * 100)}%` }} />
        </span>
        {into}/{span}
      </span>
    </Link>
  );
}
