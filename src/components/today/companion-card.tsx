"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowRight } from "@/components/icons";
import { Pet } from "@/components/rewards/pet";
import { Gem } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useAssignments, useTasks } from "@/lib/hooks";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { isMissingLike } from "@/lib/counts";
import { itemById, PETS } from "@/lib/rewards/catalog";
import { buddyLine, type BuddyNext } from "@/lib/rewards/buddy";
import { openAssignment, openTask } from "@/lib/open-item";
import { cn } from "@/lib/utils";

/**
 * Your companion on Today: it reacts when you finish things, says one
 * useful thing about what to do next (shaped by its perk), and shows the
 * gems its perk has paid. Hidden without a companion, with Rewards off, or
 * when the Companion card is turned off in Customize.
 */
export function CompanionCard({ className }: { className?: string }) {
  const r = useRewards();
  const [widgets] = useDashboardWidgets();
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const c = r.companion;
  const p = r.progress;
  const tz = timezone ?? "America/New_York";

  // The soonest thing still to do in the next two weeks, and today's counts.
  const plan = useMemo(() => {
    const now = DateTime.now().setZone(tz);
    const nowMs = now.toMillis();
    const horizon = nowMs + 14 * 86_400_000;
    let next: (BuddyNext & { open: () => void; due: number }) | null = null;
    let dueToday = 0;
    let missing = 0;
    const consider = (title: string, dueIso: string, assignment: boolean, open: () => void) => {
      const due = Date.parse(dueIso);
      const d = DateTime.fromMillis(due, { zone: tz });
      if (d.hasSame(now, "day")) dueToday++;
      if (due <= nowMs || due > horizon || (next && next.due <= due)) return;
      const days = Math.round(d.startOf("day").diff(now.startOf("day"), "days").days);
      next = { title, days, when: days === 0 ? "today" : days === 1 ? "tomorrow" : d.toFormat("cccc"), assignment, open, due };
    };
    for (const a of assignments) {
      if (a.hidden || a.status === "excused") continue;
      if (isMissingLike(a) && !a.submittedAt) missing++;
      if (!a.dueAt || a.submittedAt || a.status === "completed") continue;
      consider(a.name, a.dueAt, true, () => openAssignment(a.id));
    }
    for (const t of tasks) {
      if (!t.dueAt || t.completed) continue;
      consider(t.title, t.dueAt, false, () => openTask(t.id));
    }
    return { next: next as (BuddyNext & { open: () => void; due: number }) | null, dueToday, missing, hour: now.hour };
    // Re-reads when the minute ticks in useRewards (progress changes).
  }, [assignments, tasks, tz, p?.today, p?.todayDone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gems the perk just paid float up from the companion; it hops too.
  const art = useRef<HTMLButtonElement>(null);
  const seen = useRef<number | null>(null);
  const [pops, setPops] = useState<{ id: number; gems: number }[]>([]);
  const [hearts, setHearts] = useState<number[]>([]);
  const today = c?.gems.today ?? 0;
  useEffect(() => {
    if (seen.current !== null && today > seen.current) {
      const gems = today - seen.current;
      const id = Date.now();
      setPops((x) => [...x.slice(-2), { id, gems }]);
      setTimeout(() => setPops((x) => x.filter((g) => g.id !== id)), 2200);
    }
    seen.current = today;
  }, [today]);
  useEffect(() => {
    const hop = () => art.current?.animate([{ transform: "translateY(0)" }, { transform: "translateY(-14%) scale(1.06)" }, { transform: "translateY(0)" }], { duration: 520, easing: "cubic-bezier(.2,1.5,.4,1)" });
    window.addEventListener("docket:xp", hop);
    return () => window.removeEventListener("docket:xp", hop);
  }, []);

  if (!c || !p || r.shared || !r.enabled || !widgets.companion) return null;
  const item = itemById(c.id);
  const name = item?.name ?? "Your companion";
  const n = plan.next;
  const line = buddyLine({
    name,
    species: PETS[c.id].species,
    stage: c.stage,
    perk: c.level ? c.perk.short[c.level - 1] : c.perk.short[0],
    toHatch: c.next ? Math.max(0, c.next.at - c.since) : 0,
    streak: p.streak,
    streakAtRisk: p.streakAtRisk,
    todayDone: p.todayDone,
    dueToday: plan.dueToday,
    missing: plan.missing,
    hour: plan.hour,
    next: n,
  });
  const pat = () => {
    art.current?.animate([{ transform: "rotate(0)" }, { transform: "rotate(-8deg) scale(1.05)" }, { transform: "rotate(8deg) scale(1.05)" }, { transform: "rotate(0)" }], { duration: 560, easing: "ease-in-out" });
    const id = Date.now();
    setHearts((h) => [...h.slice(-3), id]);
    setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1400);
  };

  return (
    <section className={cn("glass @container/pal relative mt-4 overflow-hidden rounded-[var(--radius-xl)] p-4 sm:px-5", className)} aria-label={`${name}, your companion`}>
      <div className="flex items-start gap-4">
        <div className="relative shrink-0">
          <button ref={art} type="button" onClick={pat} aria-label={`Pat ${name}`} className="grid size-[72px] place-items-center rounded-[22px] bg-overlay-hover/70 transition-transform active:scale-95 sm:size-20">
            <Pet id={c.id} stage={c.stage} mood={c.mood} className="size-[60px] sm:size-[68px]" />
          </button>
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
            <AnimatePresence>
              {hearts.map((h) => (
                <motion.span key={h} initial={{ opacity: 0, y: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0], y: -34, scale: 1 }} transition={{ duration: 1.3, ease: "easeOut" }} className="absolute text-[18px] text-rose-500">
                  ♥
                </motion.span>
              ))}
              {pops.map((g) => (
                <motion.span key={g.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: [0, 1, 1, 0], y: -30 }} transition={{ duration: 2, times: [0, 0.15, 0.7, 1] }} className="absolute flex items-center gap-1 whitespace-nowrap rounded-full bg-surface px-2 py-0.5 text-[12px] font-bold tabular-nums text-foreground shadow-md">
                  +{g.gems} <Gem className="size-3.5" />
                </motion.span>
              ))}
            </AnimatePresence>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-foreground-muted">
            <span className="font-semibold text-foreground">{name}</span>
            <span aria-hidden className="text-foreground-subtle">·</span>
            <span>{c.name}</span>
            <Link href="/rewards?tab=me" className="ml-auto rounded-full bg-overlay-hover px-2.5 py-0.5 text-[12px] font-semibold text-foreground-muted transition-colors hover:text-foreground" title={c.perkLine}>
              {c.perk.name}{c.level ? ` · ${c.perk.short[c.level - 1]}` : " · after it hatches"}
            </Link>
          </div>
          {/* The speech bubble. */}
          <p className="relative mt-2 rounded-[16px] rounded-tl-[6px] bg-surface/80 px-3 py-2 text-[15px] leading-snug text-foreground [overflow-wrap:anywhere]">{line.text}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            {c.level > 0 ? (
              <span className="flex items-center gap-1.5 text-[13px] text-foreground-muted">
                <Gem className="size-4" />
                <span><span className="font-semibold tabular-nums text-foreground">{c.gems.today}</span> today · <span className="tabular-nums">{c.gems.week}</span> this week</span>
              </span>
            ) : (
              <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-foreground-muted">
                <span className="rw-bar h-1.5 w-24 shrink-0"><span className="rw-bar-fill block h-full" style={{ width: `${Math.max(4, c.into * 100)}%` }} /></span>
                Hatches in {Math.max(0, (c.next?.at ?? 0) - c.since).toLocaleString()} XP
              </span>
            )}
            {line.cta && n && (
              <button type="button" onClick={n.open} className="glass-tint ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-accent-foreground">
                Start {n.title.length > 22 ? "it" : n.title} <ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

