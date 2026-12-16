"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { CalendarClock, X } from "@/components/icons";
import { useAssignments, useTasks } from "@/lib/hooks";
import { useWellbeing } from "@/lib/wellbeing-prefs";
import { useBannerTurn } from "@/lib/today-banners";
import { isSundayEvening, weekPreview } from "@/lib/week-preview";
import { askDocket } from "@/lib/ui-bus";
import { CALM_TRANSITION } from "@/lib/motion";

/**
 * Sunday reset (3.22.0): on Sunday evenings, a one-minute look at the week
 * ahead on Today (what's due, the heavy days, where to start). Put away
 * once, it's back next Sunday. On for everyone; off in Settings > Wellbeing.
 */
export function SundayReset() {
  const [prefs, set] = useWellbeing();
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  // Read in the student's saved time zone, like the greeting, so the server
  // already knows it's Sunday evening and the card takes its place in the
  // first paint (a late banner waits behind whatever is showing). A slow tick
  // brings it in if Today is left open into the evening.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 10 * 60_000);
    return () => window.clearInterval(id);
  }, []);
  const now = DateTime.now().setZone(timezone ?? "America/New_York");

  const today = now.toISODate();
  const want = prefs.sundayReset && isSundayEvening(now) && prefs.resetDay !== today;
  const turn = useBannerTurn("sunday", want);
  const nowMinute = now.toFormat("yyyy-LL-dd HH:mm");
  const week = useMemo(() => {
    if (!want) return null;
    const at = DateTime.fromFormat(nowMinute, "yyyy-LL-dd HH:mm", { zone: timezone ?? "America/New_York" });
    const items = [
      ...assignments.filter((a) => !a.hidden).map((a) => ({ title: a.name, dueAt: a.dueAt, done: a.status === "completed" || a.status === "excused" })),
      ...tasks.map((t) => ({ title: t.title, dueAt: t.dueAt, done: t.completed })),
    ];
    return weekPreview(items, at);
  }, [assignments, tasks, nowMinute, timezone, want]);

  const dismiss = () => set({ resetDay: today });
  const max = Math.max(1, ...(week?.days.map((d) => d.count) ?? [1]));

  return (
    <AnimatePresence initial={false}>
      {turn && week && (
        <motion.section
          key="sunday"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
          transition={CALM_TRANSITION}
          aria-label="Your week ahead"
          className="glass relative mt-3 rounded-[var(--r-xl)] p-4 pr-12 sm:p-5 sm:pr-14"
        >
          <button type="button" onClick={dismiss} aria-label="Put away until next Sunday" className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"><X className="size-4" /></button>
          <p className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground"><CalendarClock className="size-4 text-accent" />Your week ahead</p>
          <p className="mt-1 text-[14px] leading-relaxed text-foreground-muted">
            {week.total === 0
              ? "Nothing due in the next seven days. Enjoy the quiet."
              : `${week.total} ${week.total === 1 ? "thing" : "things"} due this week${week.heavy.length ? `, most on ${week.heavy.slice(0, 2).map((d) => d.label).join(" and ")}` : ""}.`}
          </p>
          {week.total > 0 && (
            <>
              <div className="mt-3 grid max-w-md grid-cols-7 items-end gap-1.5" aria-hidden>
                {week.days.map((d) => (
                  <div key={d.iso} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold tabular-nums text-foreground-muted">{d.count || ""}</span>
                    <div className="flex h-12 w-full items-end justify-center">
                      <span className="w-2.5 rounded-full bg-accent sm:w-3" style={{ height: `${Math.max(d.count ? 20 : 8, (d.count / max) * 100)}%`, opacity: d.count ? 1 : 0.2 }} />
                    </div>
                    <span className="text-[11px] font-medium text-foreground-subtle">{d.label}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[13px] font-semibold text-foreground">Start with</p>
              <ul className="mt-1 flex flex-col gap-0.5 text-[14px] text-foreground-muted">
                {week.first.map((f) => (
                  <li key={f.title + f.when} className="flex min-w-0 gap-2"><span className="w-8 shrink-0 text-foreground-subtle">{f.when}</span><span className="truncate">{f.title}</span></li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => { dismiss(); askDocket("Help me plan my week: what's due in the next 7 days, which days are heavy, and a calm order to do things in with time for breaks."); }} className="glass-tint flex h-10 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground transition-[scale] active:scale-[0.97]">Plan my week</button>
                <button type="button" onClick={dismiss} className="flex h-10 items-center rounded-full px-4 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover">Got it</button>
              </div>
            </>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
