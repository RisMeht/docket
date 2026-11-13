"use client";

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { playFx } from "@/lib/rewards/fx";
import { CALM_EASE } from "@/lib/motion";

/**
 * The payoff for finishing your week. While things are left, a slim bar
 * fills as you check them off ("This week: 4 of 7 done"). When the last one
 * goes, it becomes a "Week cleared" card with a check that draws itself and
 * a one-time confetti burst, and it stays for the rest of the week.
 */
export function WeekProgress({ done, total, weekKey }: { done: number; total: number; weekKey: string }) {
  const reduce = useReducedMotion();
  const cleared = total > 0 && done >= total;
  const ref = useRef<HTMLDivElement>(null);
  const wasCleared = useRef<boolean | null>(null);

  // Confetti once: the moment you clear it (or the first time you see it cleared this week).
  useEffect(() => {
    const first = wasCleared.current === null;
    const prev = wasCleared.current;
    wasCleared.current = cleared;
    if (!cleared || reduce) return;
    const key = `docket-week-cleared-${weekKey}`;
    let seen = false;
    try { seen = !!localStorage.getItem(key); } catch {}
    if (first && seen) return;
    if (!first && prev) return;
    try { localStorage.setItem(key, "1"); } catch {}
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const t = setTimeout(() => playFx("fx-confetti", r.left + 40, r.top + r.height / 2), 350);
    return () => clearTimeout(t);
  }, [cleared, reduce, weekKey]);

  if (total === 0) return null;

  if (cleared) {
    return (
      <motion.div
        ref={ref}
        initial={reduce ? false : { opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: CALM_EASE }}
        className="mx-1 mb-1 mt-2 flex items-center gap-4 rounded-[20px] bg-gradient-to-br from-success/18 via-accent-soft to-accent/12 px-4 py-4"
      >
        <svg viewBox="0 0 48 48" className="size-12 shrink-0" aria-hidden>
          <circle cx="24" cy="24" r="22" className="fill-success" />
          <motion.path
            d="M14 24.5l7 7 13-14"
            fill="none"
            stroke="white"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: 0.25, ease: CALM_EASE }}
          />
        </svg>
        <div className="min-w-0">
          <p className="text-[19px] font-bold leading-tight tracking-[-0.02em] text-foreground">Week cleared</p>
          <p className="mt-0.5 text-[14px] leading-snug text-foreground-muted">
            All {total} {total === 1 ? "thing" : "things"} due this week {total === 1 ? "is" : "are"} done. Anything below is for next week or later.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <div ref={ref} className="mx-1 mb-1 mt-2 rounded-[16px] bg-overlay-hover/70 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold text-foreground">This week</p>
        <p className="text-[13px] font-medium tabular-nums text-foreground-muted">
          <span className="font-bold text-foreground">{total - done}</span> left by Sunday · {done} done
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
        <motion.div className="h-full origin-left rounded-full bg-accent" initial={false} animate={{ scaleX: total ? done / total : 0 }} transition={{ duration: 0.6, ease: CALM_EASE }} />
      </div>
    </div>
  );
}
