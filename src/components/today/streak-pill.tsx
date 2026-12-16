"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

/** The streak, small: the flame and the number, opening Rewards. Level
 * and XP live in the account menu and on the Rewards page. */
export function StreakPill() {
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
