"use client";

import { DailyQuote } from "@/components/today/daily-quote";
import { useState, type ReactNode } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AlertCircle, ChevronRight, Clock, Moon, MoreHorizontal, Share, SlidersHorizontal, Target } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { GlowLight } from "@/components/rewards/glow-light";
import { Flame } from "@/components/rewards/art";
import { ShareWeekDialog } from "@/components/share/share-week";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

/** One quiet figure in the summary line; tapping it goes where it points. */
export type HeroFigure = { key: string; label: ReactNode; onClick?: () => void; title?: string };

/**
 * The top of Today: the date, the greeting, one quiet line of what this
 * week holds, and the streak. Every tool (plan the night, focus timer,
 * share) waits in one "•••" menu, with Customize Today beside it. Missing work earns a single
 * slim red row that opens Catch up.
 */
export function TodayHero({
  dateLine,
  countdown,
  greeting,
  figures,
  missing,
  catchUpLine,
  onCatchUp,
  plan,
  hour,
  catchUpClassName,
}: {
  dateLine: string;
  /** A seasonal countdown ("19 days to Christmas"), dropped on narrow screens. */
  countdown?: string | null;
  greeting: string;
  figures: HeroFigure[];
  missing: number;
  catchUpLine: string;
  onCatchUp: () => void;
  /** Today's plan, when there is one: how many things and about how long. */
  plan: { count: number; time: string } | null;
  hour: number;
  /** Extra classes for the Catch up row (Today hides it where its side rail shows missing work). */
  catchUpClassName?: string;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const late = hour >= 21;
  return (
    <header className="today-hero page-heading has-glow glass relative overflow-hidden rounded-[var(--r-xl)] px-5 pb-5 pt-4 sm:px-7 sm:pb-6 sm:pt-5">
      <GlowLight />
      <div className="flex items-center justify-between gap-3">
        {/* Clock-based lines (date, greeting, countdown) can tick over between
            the server render and hydration; accept that instead of repainting. */}
        <p className="min-w-0 truncate text-[14px] font-medium text-foreground-muted" suppressHydrationWarning>
          {dateLine}
          {countdown && <span className="max-sm:hidden" suppressHydrationWarning> · {countdown}</span>}
        </p>
        <div className="-mr-2 flex shrink-0 items-center gap-1">
          <StreakPill />
          <button
            type="button"
            onClick={() => openUi("customize-today")}
            aria-label="Customize Today"
            title="Customize Today"
            className="lg-hit grid size-8 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
          >
            <SlidersHorizontal className="size-[17px]" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Today tools" data-tour="plan-menu" className="lg-hit grid size-8 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                <MoreHorizontal className="size-[18px]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onClick={() => openUi(late ? "plan-tomorrow" : "plan-tonight")}>
                {late ? <Moon className="size-3.5" /> : <Clock className="size-3.5" />}
                {plan ? (hour >= 15 ? "Tonight's plan" : "Today's plan") : late ? "Plan tomorrow" : "Plan tonight"}
                {plan && <span className="t-num ml-auto pl-3 text-[12px] text-foreground-subtle">{plan.count} · {plan.time}</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openUi("focus")}>
                <Target className="size-3.5" /> Focus timer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShareOpen(true)}>
                <Share className="size-3.5" /> Share my week
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <h1 className="mt-1 text-balance text-[30px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground [overflow-wrap:anywhere] sm:text-[36px]" suppressHydrationWarning>{greeting}</h1>
      <DailyQuote />

      {figures.length > 0 && (
        <p className="t-num mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] text-foreground-muted">
          {figures.map((f, i) => (
            <span key={f.key} className="contents">
              {i > 0 && <span aria-hidden className="text-foreground-subtle">·</span>}
              {f.onClick ? (
                <button type="button" onClick={f.onClick} title={f.title} className="hit-44 -mx-1 whitespace-nowrap rounded-md px-1 transition-colors hover:bg-overlay-hover hover:text-foreground">
                  {f.label}
                </button>
              ) : (
                <span className="whitespace-nowrap">{f.label}</span>
              )}
            </span>
          ))}
        </p>
      )}

      {missing > 0 && (
        <button
          type="button"
          onClick={onCatchUp}
          aria-label={`Catch up on ${missing} missing`}
          className={cn("mt-4 flex h-10 w-full items-center gap-2 rounded-full bg-danger/10 px-4 text-left text-[14px] text-danger transition-colors hover:bg-danger/15", catchUpClassName)}
        >
          <AlertCircle className="size-4 shrink-0" weight="bold" />
          <span className="shrink-0 font-semibold">Catch up</span>
          <span className="t-num shrink-0 font-semibold">{missing} missing</span>
          {catchUpLine && <span className="min-w-0 truncate text-danger/75 max-sm:hidden">· {catchUpLine}</span>}
          <ChevronRight className="ml-auto size-4 shrink-0" />
        </button>
      )}
      <ShareWeekDialog open={shareOpen} onOpenChange={setShareOpen} />
    </header>
  );
}

/** The streak, small: the flame and the number, opening Rewards. Level
 * and XP live in the account menu and on the Rewards page. */
function StreakPill() {
  const { progress: p, state, shared, enabled } = useRewards();
  const [widgets] = useDashboardWidgets();
  if (shared || !enabled || !widgets.progress || !p || !state) return null;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";
  return (
    <Link
      href="/rewards"
      data-tour="rewards"
      aria-label={`${p.streak} day streak. Open Rewards`}
      title={p.streak === 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep your streak" : `${p.streak} day streak`}
      className={cn(
        "flex h-8 items-center gap-1 rounded-full pl-2 pr-2.5 text-[14px] font-semibold transition-[scale,background-color] active:scale-95",
        p.streak > 0 ? "bg-orange-500/10 text-[#c2410c] hover:bg-orange-500/15 dark:text-orange-300" : "bg-overlay-hover text-foreground-muted hover:bg-overlay-hover-strong"
      )}
    >
      <Flame state={flame} className="h-[18px] w-[14px]" />
      <span className="t-num t-rounded">
        <AnimatedNumber value={p.streak} />
      </span>
    </Link>
  );
}
