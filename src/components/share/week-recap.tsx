"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, Share } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Flame, Gem } from "@/components/rewards/art";
import { ShareWeekDialog } from "@/components/share/share-week";
import { useRewards } from "@/lib/use-rewards";
import { useLeague } from "@/lib/use-league";
import { usePromptTurn } from "@/lib/prompt-queue";
import { useUiEvent } from "@/lib/ui-bus";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const KEY = "docket-recap-seen";

/**
 * Your week, Wrapped-style: a few big cards on Sunday evening or Monday
 * (once a week, when there's something to show), and from search any time.
 * Built from what Rewards already counts; nothing new is tracked.
 */
export function WeekRecap() {
  const r = useRewards();
  const { league } = useLeague(r.enabled);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [share, setShare] = useState(false);

  const week = useMemo(() => {
    const p = r.progress;
    if (!p) return null;
    const today = DateTime.fromISO(p.today);
    // Sunday evening and Monday look back at the week that's ending/ended.
    const end = today.weekday === 1 ? today.minus({ days: 1 }) : today;
    const start = end.startOf("week");
    const inWeek = p.events.filter((e) => e.day >= start.toISODate()! && e.day <= end.toISODate()! && e.xp > 0);
    const work = inWeek.filter((e) => e.kind === "assignment" || e.kind === "task");
    const byDay = new Map<string, number>();
    for (const e of work) byDay.set(e.day, (byDay.get(e.day) ?? 0) + 1);
    const best = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
    return {
      key: start.toISODate()!,
      range: `${start.toFormat("LLL d")} to ${end.toFormat("LLL d")}`,
      done: work.length,
      xp: inWeek.reduce((n, e) => n + e.xp, 0),
      days: byDay.size,
      best: best ? { day: DateTime.fromISO(best[0]).toFormat("cccc"), n: best[1] } : null,
      streak: p.streak,
    };
  }, [r.progress]);

  // Once a week, Sunday from 5pm or any time Monday, if the week had work.
  useEffect(() => {
    if (!week || week.done < 1 || !r.enabled) return;
    const now = DateTime.now();
    const time = (now.weekday === 7 && now.hour >= 17) || now.weekday === 1;
    if (!time) return;
    let seen = "";
    try {
      seen = localStorage.getItem(KEY) ?? "";
    } catch {}
    if (seen === week.key) return;
    const t = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(t);
  }, [week, r.enabled]);
  useUiEvent("week-recap", () => {
    setI(0);
    setOpen(true);
  });
  const turn = usePromptTurn("week-recap", open, "nice");
  const close = () => {
    setOpen(false);
    try {
      if (week) localStorage.setItem(KEY, week.key);
    } catch {}
  };

  if (!week) return null;
  const cards = [
    { tone: "from-indigo-500 to-violet-600", big: String(week.done), label: week.done === 1 ? "thing finished this week" : "things finished this week", sub: week.days ? `on ${week.days} ${week.days === 1 ? "day" : "days"}` : "" },
    { tone: "from-amber-400 to-orange-600", big: week.best ? week.best.day : "Steady", label: week.best ? "was your biggest day" : "a calm week", sub: week.best ? `${week.best.n} done that day` : "" },
    { tone: "from-rose-500 to-pink-600", big: String(week.streak), label: "day streak", sub: week.streak ? "Weekends never break it" : "Start a new one tomorrow", icon: <Flame className="h-10 w-8" /> },
    { tone: "from-sky-500 to-cyan-600", big: `+${week.xp.toLocaleString()}`, label: "XP and gems earned", sub: league?.joined ? `#${league.rank} in ${league.tierName} League` : "", icon: <Gem className="size-9" /> },
  ];
  const c = cards[i]!;
  return (
    <>
      <Dialog open={turn} onOpenChange={(v) => !v && close()}>
        <DialogContent className="max-w-sm overflow-hidden p-0">
          <DialogTitle className="sr-only">Your week</DialogTitle>
          <DialogDescription className="sr-only">{week.range}</DialogDescription>
          <div className={cn("relative h-[420px] bg-gradient-to-br p-6 text-white", c.tone)}>
            <div className="flex gap-1 pr-10">
              {cards.map((_, k) => <span key={k} className={cn("h-1 flex-1 rounded-full", k <= i ? "bg-white" : "bg-white/35")} />)}
            </div>
            <p className="mt-4 text-[13px] font-semibold opacity-90">Your week · {week.range}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: CALM_EASE }} className="absolute inset-x-6 top-[120px]">
                {c.icon && <div className="mb-3">{c.icon}</div>}
                <p className="text-[64px] font-bold leading-none tracking-[-0.04em] [overflow-wrap:anywhere]">{c.big}</p>
                <p className="mt-2 text-[20px] font-semibold leading-tight">{c.label}</p>
                {c.sub && <p className="mt-2 text-[15px] opacity-90">{c.sub}</p>}
              </motion.div>
            </AnimatePresence>
            <button type="button" aria-label="Back" onClick={() => setI((k) => Math.max(0, k - 1))} className="absolute inset-y-0 left-0 w-1/3" />
            <button type="button" aria-label="Next" onClick={() => (i < cards.length - 1 ? setI(i + 1) : close())} className="absolute inset-y-0 right-0 w-2/3" />
          </div>
          <div className="flex items-center justify-between gap-2 p-3">
            <div className="flex gap-1">
              <button type="button" onClick={() => setI((k) => Math.max(0, k - 1))} disabled={i === 0} aria-label="Previous card" className="hover-surface grid size-10 place-items-center rounded-full disabled:opacity-40"><ChevronLeft className="size-5" /></button>
              <button type="button" onClick={() => setI((k) => Math.min(cards.length - 1, k + 1))} disabled={i === cards.length - 1} aria-label="Next card" className="hover-surface grid size-10 place-items-center rounded-full disabled:opacity-40"><ChevronRight className="size-5" /></button>
            </div>
            <button type="button" onClick={() => { close(); setShare(true); }} className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
              <Share className="size-4" /> Share my week
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <ShareWeekDialog open={share} onOpenChange={setShare} />
    </>
  );
}
