"use client";

import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { Fluent } from "@/components/rewards/fluent";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { RULES } from "@/lib/rewards/engine";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Shared Rewards pieces (bars, quest rings, the footer, How XP works) and
 * Progress lives in progress.tsx.
 */

type R = ReturnType<typeof useRewards>;
export type Go = (tab: string) => void;

// ------------------------------------------------------------ primitives

/** A treasure chest (our own drawing). Opens when the quest is done. */
/** A quest's reward: a wrapped gift, opened (a party popper) once it's done. */
export function Chest({ open = false, className }: { open?: boolean; className?: string }) {
  return <Fluent name={open ? "party-popper" : "wrapped-gift"} className={cn("shrink-0", !open && "opacity-90", className)} />;
}

/** A rounded progress bar in the accent, with an optional label beside it. */
export function Bar({ value, label, color, className, tall = true }: { value: number; label?: string; color?: string; className?: string; tall?: boolean }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("rw-bar min-w-0 flex-1", tall ? "h-2.5" : "h-1.5")} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
        <motion.span className="rw-bar-fill" style={color ? { background: color } : undefined} initial={reduce ? false : { width: 0 }} animate={{ width: `${pct > 0 ? Math.max(4, pct * 100) : 0}%` }} transition={{ duration: 0.7, ease: CALM_EASE }} />
      </div>
      {label && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{label}</span>}
    </div>
  );
}

/** A bordered card with a bold title and an uppercase link on the right. */
export function Card({ title, action, onAction, children, className, extra }: { title?: React.ReactNode; action?: string; onAction?: () => void; children: React.ReactNode; className?: string; extra?: React.ReactNode }) {
  return (
    <section className={cn("glass rw-card p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
          {extra}
          {action && onAction && (
            <button type="button" onClick={onAction} className="hover-surface -mr-2 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
              {action}
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function hoursLeft() {
  const now = DateTime.now();
  const h = Math.ceil(now.endOf("day").diff(now, "hours").hours);
  return h <= 1 ? "Under an hour" : `${h} hours`;
}

/** A quest's progress as a ring that fills; a check when it's done. */
export function QuestRing({ value, done, size = 40 }: { value: number; done: boolean; size?: number }) {
  const sw = size / 9, r = (size - sw) / 2, c = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? "var(--success)" : "none"} stroke="var(--overlay-hover-strong)" strokeWidth={done ? 0 : sw} />
        {!done && <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeLinecap="round" strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - Math.max(0.02, value)) }} transition={{ duration: 0.7, ease: CALM_EASE }} />}
      </svg>
      {done ? <Check className="absolute size-[45%] text-white" weight="bold" /> : <span className="absolute text-[11px] font-semibold tabular-nums text-foreground-muted" style={{ fontSize: size * 0.27 }}>{Math.round(value * 100)}</span>}
    </span>
  );
}

/** The small print at the bottom of the rail. */
export function RailFooter({ openHow, openPrefs, turnOff, go }: { openHow: () => void; openPrefs: () => void; turnOff: () => void; go: Go }) {
  const link = "hover-surface rounded-full px-2.5 py-1.5 text-[13px] font-semibold text-foreground-muted hover:text-foreground";
  return (
    <nav aria-label="Rewards help" className="glass rw-card flex flex-wrap justify-center gap-0.5 p-1.5">
      <button type="button" onClick={openHow} className={link}>How XP works</button>
      <button type="button" onClick={openPrefs} className={link}>Settings</button>
      <button type="button" onClick={() => go("guide")} className={link}>Docket Guides</button>
      <button type="button" onClick={turnOff} className={link}>Turn off Rewards</button>
    </nav>
  );
}

export function RushBanner({ r }: { r: R }) {
  const now = Date.now();
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  if (!active) return null;
  const mins = Math.max(1, Math.round((Date.parse(active.end) - now) / 60_000));
  return (
    <div className="glass rw-card flex items-center gap-3 px-4 py-3">
      <Gem className="size-7 shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] text-foreground"><b>Gem Rush is on.</b> Everything you finish pays double gems for {mins >= 60 ? `about ${Math.round(mins / 60)} more hour${mins >= 90 ? "s" : ""}` : `${mins} more minutes`}.</p>
    </div>
  );
}

// ------------------------------------------------------------ How XP works

export function HowXp({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>How XP works</DialogTitle>
        <DialogDescription>XP counts what you actually finish. Undoing something takes its XP back.</DialogDescription>
        <ul className="mt-3 flex flex-col">
          {[
            ["Finish an assignment", "Each class is worth about the same each week, shared out by size"],
            ["On time or early", `+${Math.round(RULES.fair.onTime * 100)}% on time, up to +${Math.round(RULES.fair.earlyThreeDays * 100)}% three days early`],
            ["Late work", `Still pays ${Math.round(RULES.fair.late * 100)}%`],
            ["Finish a task", `${RULES.taskBase} XP, more for steps and focus`],
            ["Keep a streak", `Up to +${RULES.fair.streakPer * RULES.fair.streakMaxDays} a day. A day you're caught up on never breaks it`],
            ["Clear a day", `+${RULES.fair.clearTheDay} when everything due is done`],
            ["Clean week", `+${RULES.fair.cleanWeek} for a week with nothing missed`],
            ["Quests", `+${RULES.questXp} each, +${RULES.allQuestsXp} for all three`],
          ].map(([a, b], i) => (
            <li key={a} className={cn("flex items-baseline justify-between gap-4 py-2.5 text-[14px]", i > 0 && "border-t border-border")}>
              <span className="shrink-0 font-semibold text-foreground">{a}</span>
              <span className="text-right text-foreground-muted">{b}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-foreground-muted">A class that gives lots of small assignments isn&apos;t worth more than one that gives a few big ones. Paper and Canvas work count the same. Gems are earned alongside XP and spent in the Shop. Nothing in Rewards changes your grades.</p>
      </DialogContent>
    </Dialog>
  );
}

