"use client";

import Link from "next/link";
import { DateTime } from "luxon";
import { Check, ChevronRight, Flame } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { LevelRing } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { cn } from "@/lib/utils";

/** Today's progress card: level, streak with the week's dots, and the
 * day's three quests. Taps through to Rewards. */
export function ProgressStrip({ className }: { className?: string }) {
  const { progress, shared } = useRewards();
  if (shared || !progress) return null;
  const p = progress;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = DateTime.fromISO(p.today).startOf("week").plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccccc"), on: p.activeDays.includes(key), today: key === p.today, weekend: d.weekday >= 6, future: key > p.today };
  });
  const questsDone = p.quests.filter((q) => q.done).length;

  return (
    <Link href="/rewards" className={cn("glass group relative block rounded-[var(--radius-xl)] p-4 transition-transform duration-200 active:scale-[0.99] sm:p-5", className)} style={{ position: "relative" }}>
      <div className="flex items-center gap-4">
        <LevelRing level={p.level} progress={p.levelProgress} size={62} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            {p.levelTitle}
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-accent">
              <AnimatedNumber value={p.earned - p.levelFrom} /> / {p.levelTo - p.levelFrom} XP
            </span>
          </p>
          <p className="mt-0.5 text-[12.5px] text-foreground-muted">
            {p.streak > 0
              ? p.streakAtRisk
                ? `Finish one thing today to keep your ${p.streak} day streak`
                : `${p.streak} day streak. Nice.`
              : "Finish something today to start a streak"}
          </p>
        </div>
        <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[15px] font-bold tabular-nums", p.streak > 0 ? "bg-[#f97316]/12 text-[#ea580c]" : "bg-overlay-hover text-foreground-subtle")}>
          <Flame className={cn("size-[18px]", p.streak > 0 && !p.streakAtRisk && "flame-live")} weight="bold" />
          <AnimatedNumber value={p.streak} />
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-hover:translate-x-0.5 sm:block" />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="flex gap-1.5" aria-label="This week">
          {week.map((d) => (
            <span
              key={d.key}
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                d.on ? "bg-[#f97316] text-white" : d.today ? "bg-overlay-hover-strong text-foreground ring-2 ring-[#f97316]/50" : d.future ? "bg-overlay-hover text-foreground-subtle/60" : d.weekend ? "bg-overlay-hover text-foreground-subtle" : "bg-danger/10 text-danger/70"
              )}
              title={d.key}
            >
              {d.on ? <Check className="size-3" weight="bold" /> : d.label}
            </span>
          ))}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {p.quests.map((q) => (
            <span
              key={q.id}
              title={`${q.title}: ${q.hint}`}
              className={cn("hidden max-w-[150px] items-center gap-1 truncate rounded-full px-2.5 py-1 text-[11.5px] font-semibold sm:flex", q.done ? "bg-success/12 text-success" : "bg-overlay-hover text-foreground-muted")}
            >
              {q.done && <Check className="size-3 shrink-0" weight="bold" />}
              <span className="truncate">{q.title}</span>
            </span>
          ))}
          <span className="rounded-full bg-overlay-hover px-2.5 py-1 text-[11.5px] font-bold tabular-nums text-foreground-muted sm:hidden">
            {questsDone}/3 quests
          </span>
        </div>
      </div>
    </Link>
  );
}
