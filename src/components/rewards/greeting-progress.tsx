"use client";

import Link from "next/link";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/**
 * The streak, as part of the greeting: a big flame and number, the week as
 * seven dots, and (small, quiet) your level underneath. XP is deliberately
 * the least important thing here.
 */
export function GreetingProgress({ className }: { className?: string }) {
  const { progress: p, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  if (shared || !enabled || !widgets.progress || !p || !state) return null;
  const compact = state.prefs.widget === "compact";
  const frozen = new Set(state.frozenDays);
  const lit = p.streak > 0 && !p.streakAtRisk;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = DateTime.fromISO(p.today).startOf("week").plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccccc"), on: p.activeDays.includes(key), ice: frozen.has(key), today: key === p.today, weekend: d.weekday >= 6, future: key > p.today };
  });
  const caption = p.streak === 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep it" : "You're on a roll";

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      aria-label={`${p.streak} day streak, level ${p.level}. Open Rewards`}
      className={cn(
        "group relative block shrink-0 overflow-hidden rounded-[24px] transition-transform duration-300 active:scale-[0.985]",
        compact ? "p-3 pr-4" : "w-full p-4 sm:w-[272px]",
        lit ? "bg-gradient-to-br from-amber-100/90 via-orange-50/80 to-white/70 dark:from-amber-400/15 dark:via-orange-400/8 dark:to-transparent" : "bg-overlay-hover/80",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_0_0_0.5px_var(--border-strong)]",
        className
      )}
    >
      <div className={cn("flex items-center", compact ? "gap-2.5" : "gap-3.5")}>
        <motion.span initial={{ scale: 0.6, opacity: 0, y: 6 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }} className="shrink-0">
          <Flame state={flame} className={compact ? "h-9 w-7" : "h-[84px] w-[66px]"} />
        </motion.span>
        <div className="min-w-0">
          <p className={cn("font-bold leading-none tabular-nums tracking-[-0.05em]", compact ? "text-[26px]" : "text-[48px]", lit ? "text-[#c2410c] dark:text-orange-300" : p.streak > 0 ? "text-[#c2410c]" : "text-foreground-subtle")}>
            <AnimatedNumber value={p.streak} />
          </p>
          <p className="mt-1 text-[12.5px] font-semibold text-foreground-muted">{p.streak === 1 ? "day streak" : "day streak"}</p>
        </div>
      </div>

      {!compact && (
        <>
          <div className="mt-4 flex items-center justify-between" aria-label="This week">
            {week.map((d, i) => (
              <motion.span
                key={d.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.15 + i * 0.03 }}
                title={d.key}
                className="flex flex-col items-center gap-1.5"
              >
                <span className={cn("text-[9.5px] font-bold uppercase", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label}</span>
                <span
                  className={cn(
                    "flex size-[26px] items-center justify-center rounded-full",
                    d.on
                      ? "bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-[0_3px_8px_-3px_rgba(249,115,22,0.8)]"
                      : d.ice
                        ? "bg-sky-400/25"
                        : d.today
                          ? "bg-surface shadow-[inset_0_0_0_2px_rgba(249,115,22,0.75)]"
                          : "bg-black/[0.06] dark:bg-white/10"
                  )}
                >
                  {d.on ? <Check className="size-3.5" weight="bold" /> : d.ice ? <Crystal className="size-3.5" /> : null}
                </span>
              </motion.span>
            ))}
          </div>
          <div className="mt-3.5 flex items-center justify-between gap-3 text-[11.5px]">
            <span className="min-w-0 truncate text-foreground-muted">{caption}</span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground-subtle">
              L{p.level} · {p.earned - p.levelFrom}/{p.levelTo - p.levelFrom}
            </span>
          </div>
          <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
            <motion.span className="block h-full rounded-full bg-foreground/35" initial={{ width: 0 }} animate={{ width: `${Math.max(3, p.levelProgress * 100)}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.3 }} />
          </div>
        </>
      )}
    </Link>
  );
}
