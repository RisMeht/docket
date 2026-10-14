"use client";

import Link from "next/link";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, ChevronRight } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem } from "@/components/rewards/art";
import { LevelRing } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/** Today's progress card: a liquid glass panel with the level ring, the XP
 * bar, a streak capsule, the week as glass nodes and the day's quests as a
 * segmented track. Taps through to Rewards. */
export function ProgressStrip({ className, embedded = false }: { className?: string; embedded?: boolean }) {
  const { progress, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  if (shared || !enabled || !widgets.progress || !progress || !state) return null;
  const compact = state.prefs.widget === "compact";
  const p = progress;
  const frozen = new Set(state.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = DateTime.fromISO(p.today).startOf("week").plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccccc"), on: p.activeDays.includes(key), ice: frozen.has(key), today: key === p.today, weekend: d.weekday >= 6, future: key > p.today };
  });
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  const questsDone = p.quests.filter((q) => q.done).length;
  const xpIn = p.earned - p.levelFrom;
  const xpSpan = p.levelTo - p.levelFrom;

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      className={cn(
        "group relative block transition-transform duration-300 active:scale-[0.995]",
        embedded ? "-mx-2 mt-5 rounded-[22px] border-t border-border/70 px-2 pb-1 pt-4 hover:bg-overlay-hover/60" : "reward-glass reward-hero overflow-hidden rounded-[26px] p-4 sm:p-5",
        className
      )}
      style={{ position: "relative" }}
    >
      <div className="relative flex items-center gap-4">
        <LevelRing level={p.level} progress={p.levelProgress} size={68} stroke={6} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <p className="text-[17px] font-semibold tracking-[-0.025em] text-foreground">{p.levelTitle}</p>
            <p className="inline-flex items-center gap-1 text-[12px] font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
              <Gem className="size-3" />
              <AnimatedNumber value={xpIn} /> <span className="font-semibold text-foreground-subtle">/ {xpSpan}</span>
            </p>
          </div>
          <div className="reward-track mt-2 h-2 w-full overflow-hidden rounded-full">
            <motion.span
              className="reward-fill bar-sheen block h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(4, p.levelProgress * 100)}%` }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="mt-2 truncate text-[12.5px] text-foreground-muted">
            {p.streak > 0 ? (p.streakAtRisk ? `Finish one thing to keep your ${p.streak} day streak` : `${p.streak} day streak. Keep it going.`) : "Finish something today to start a streak"}
          </p>
        </div>
        <span className="reward-chip flex shrink-0 items-center gap-1.5 px-3 py-2">
          <Flame state={flame} className="h-7 w-[22px]" />
          <span className={cn("text-[20px] font-bold leading-none tabular-nums tracking-tight", p.streak > 0 ? "text-[#ea580c]" : "text-foreground-subtle")}>
            <AnimatedNumber value={p.streak} />
          </span>
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-foreground-subtle transition-transform duration-300 group-hover:translate-x-0.5 sm:block" />
      </div>

      {!compact && (
        <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="reward-chip flex items-center gap-1 p-1.5" aria-label="This week">
            {week.map((d, i) => (
              <motion.span
                key={d.key}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 26, delay: 0.2 + i * 0.035 }}
                title={d.key}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-[10px] font-bold",
                  d.on
                    ? "bg-gradient-to-b from-amber-300 to-orange-500 text-white shadow-[0_4px_10px_-4px_rgba(249,115,22,0.9),inset_0_1px_0_rgba(255,255,255,0.5)]"
                    : d.ice
                      ? "bg-sky-400/25 text-sky-600"
                      : d.today
                        ? "bg-surface text-foreground shadow-[inset_0_0_0_1.5px_rgba(251,146,60,0.9)]"
                        : d.future || d.weekend
                          ? "text-foreground-subtle"
                          : "bg-danger/10 text-danger/70"
                )}
              >
                {d.on ? <Check className="size-3.5" weight="bold" /> : d.ice ? <Crystal className="size-3.5" /> : d.label}
              </motion.span>
            ))}
          </div>

          <div className="ml-auto flex min-w-[150px] flex-1 items-center gap-3 sm:max-w-[330px]">
            <div className="flex flex-1 gap-1.5" aria-label={`${questsDone} of 3 quests`}>
              {p.quests.map((q) => (
                <span key={q.id} title={`${q.title}: ${q.hint}`} className="reward-track h-2 flex-1 overflow-hidden rounded-full">
                  <motion.span className={cn("block h-full rounded-full", q.done ? "bg-emerald-500" : "bg-emerald-400/60")} initial={{ width: 0 }} animate={{ width: `${q.progress * 100}%` }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
                </span>
              ))}
            </div>
            <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">
              {questsDone}/3 <span className="text-foreground-subtle">quests</span>
            </span>
          </div>
        </div>
      )}
    </Link>
  );
}
