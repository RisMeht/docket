"use client";

import { DailyQuote } from "@/components/today/daily-quote";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useFun } from "@/lib/use-fun";
import { Clock, Moon, MoreHorizontal, Share, SlidersHorizontal, Target } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { GlowLight } from "@/components/rewards/glow-light";
import { ShareWeekDialog } from "@/components/share/share-week";
import { openUi } from "@/lib/ui-bus";

// The streak is Fun only: its code (and the rewards engine) loads only then.
const StreakPill = dynamic(() => import("@/components/today/streak-pill").then((m) => m.StreakPill), { ssr: false });

/** One quiet figure in the summary line; tapping it goes where it points. */
export type HeroFigure = { key: string; label: ReactNode; onClick?: () => void; title?: string };

/**
 * The top of Today: the date, the greeting, one quiet line of what this
 * week holds, and what needs you (chips: missing, from teachers, starred).
 * Every tool (plan the night, focus timer, share, Customize Today) waits in
 * one "•••" menu. In Fun, the streak sits beside it.
 */
export function TodayHero({
  dateLine,
  countdown,
  greeting,
  figures,
  needsYou,
  plan,
  hour,
}: {
  dateLine: string;
  /** A seasonal countdown ("19 days to Christmas"), dropped on narrow screens. */
  countdown?: string | null;
  greeting: string;
  figures: HeroFigure[];
  /** The "needs you" chips (components/today/needs-you.tsx). */
  needsYou: ReactNode;
  /** Today's plan, when there is one: how many things and about how long. */
  plan: { count: number; time: string } | null;
  hour: number;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const { fun } = useFun();
  const late = hour >= 21;
  return (
    <header className="today-hero page-heading has-glow glass relative overflow-hidden rounded-[var(--r-xl)] px-5 pb-5 pt-4 sm:px-7 sm:pb-6 sm:pt-5">
      <GlowLight />
      {/* Fixed height: the streak pill is 36px on touch screens. */}
      <div className="flex h-9 items-center justify-between gap-3">
        {/* Clock-based lines (date, greeting, countdown) can tick over between
            the server render and hydration; accept that instead of repainting. */}
        <p className={cn("min-w-0 truncate text-[14px] font-medium text-foreground-muted", fun && "pr-20")} suppressHydrationWarning>
          {dateLine}
          {countdown && <span className="max-sm:hidden" suppressHydrationWarning> · {countdown}</span>}
        </p>
        {/* The streak pill (Fun) loads a moment later: it hangs off the
            left of the ••• button, so nothing already drawn moves for it. */}
        <div className="relative -mr-2 flex h-9 shrink-0 items-center">
          {fun && <span className="absolute right-full top-1/2 mr-1 -translate-y-1/2"><StreakPill /></span>}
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
              <DropdownMenuItem onClick={() => openUi("customize-today")}>
                <SlidersHorizontal className="size-3.5" /> Customize Today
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

      {needsYou}
      <ShareWeekDialog open={shareOpen} onOpenChange={setShareOpen} />
    </header>
  );
}
