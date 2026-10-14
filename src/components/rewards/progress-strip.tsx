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

/** Today's progress card: level ring, streak flame, the week as seven
 * nodes, and the day's quests. Taps through to Rewards. */
export function ProgressStrip({ className }: { className?: string }) {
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

  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      className={cn("glass reward-hero group relative block overflow-hidden rounded-[var(--radius-xl)] p-4 transition-transform duration-200 active:scale-[0.99] sm:p-5", className)}
      style={{ position: "relative" }}
    >
      <div className="relative flex items-center gap-4">
        <LevelRing level={p.level} progress={p.levelProgress} size={64} stroke={6} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-semibold tracking-[-0.02em] text-foreground">
            {p.levelTitle}
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
              <Gem className="size-3" />
              <AnimatedNumber value={p.earned - p.levelFrom} />/{p.levelTo - p.levelFrom}
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-overlay-hover-strong">
            <motion.span
              className="bar-sheen block h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(3, p.levelProgress * 100)}%` }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="mt-1.5 text-[12.5px] text-foreground-muted">
            {p.streak > 0 ? (p.streakAtRisk ? `Finish one thing to keep your ${p.streak} day streak` : `${p.streak} day streak. Keep it going.`) : "Finish something today to start a streak"}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-center">
          <Flame state={flame} className="h-9 w-7" />
          <span className={cn("-mt-0.5 text-[15px] font-bold leading-none tabular-nums", p.streak > 0 ? "text-[#ea580c]" : "text-foreground-subtle")}>
            <AnimatedNumber value={p.streak} />
          </span>
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-hover:translate-x-0.5 sm:block" />
      </div>

      {!compact && (
      <div className="relative mt-4 flex items-center gap-3">
        <div className="flex gap-1.5" aria-label="This week">
          {week.map((d, i) => (
            <motion.span
              key={d.key}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 24, delay: 0.25 + i * 0.04 }}
              title={d.key}
              className={cn(
                "relative flex size-7 items-center justify-center rounded-full text-[10px] font-bold",
                d.on
                  ? "bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-[0_3px_8px_-3px_rgba(249,115,22,0.8)]"
                  : d.ice
                    ? "bg-sky-400/20 text-sky-600"
                    : d.today
                      ? "bg-overlay-hover-strong text-foreground ring-2 ring-orange-400/70"
                      : d.future || d.weekend
                        ? "bg-overlay-hover text-foreground-subtle"
                        : "bg-danger/10 text-danger/70"
              )}
            >
              {d.on ? <Check className="size-3.5" weight="bold" /> : d.ice ? <Crystal className="size-3.5" /> : d.label}
            </motion.span>
          ))}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {p.quests.map((q) => (
            <span
              key={q.id}
              title={`${q.title}: ${q.hint}`}
              className={cn("hidden max-w-[150px] items-center gap-1 truncate rounded-full px-2.5 py-1 text-[11.5px] font-semibold sm:flex", q.done ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-overlay-hover text-foreground-muted")}
            >
              {q.done && <Check className="size-3 shrink-0" weight="bold" />}
              <span className="truncate">{q.title}</span>
            </span>
          ))}
          <span className="whitespace-nowrap rounded-full bg-overlay-hover px-2.5 py-1 text-[11.5px] font-bold tabular-nums text-foreground-muted sm:hidden">{questsDone}/3</span>
        </div>
      </div>
      )}
    </Link>
  );
}
