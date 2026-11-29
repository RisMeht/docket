"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, BookOpen, Check, Clock, Plus, RefreshCw, Sparkles } from "@/components/icons";
import { Pet } from "@/components/rewards/pet";
import { Gem } from "@/components/rewards/art";
import { openFocusRoom } from "@/components/focus/focus-room";
import { useAssignments, useTasks } from "@/lib/hooks";
import { usePlan } from "@/lib/plan";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { isMissingLike } from "@/lib/counts";
import { friendlyCourseName } from "@/lib/course-name";
import { primarySubmissionType } from "@/lib/submission-types";
import { itemById, PETS } from "@/lib/rewards/catalog";
import { perkNudge } from "@/lib/rewards/buddy";
import { openAssignment, openTask } from "@/lib/open-item";
import { askDocket, openUi } from "@/lib/ui-bus";
import { askPrompt, dueLine, rankNext, type NextCandidate, type NextPick } from "@/lib/whats-next";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TONE = { danger: "text-danger bg-danger/10", warning: "text-warning bg-warning/12", calm: "text-foreground-muted bg-overlay-hover" } as const;

/**
 * What's next: one card that answers "what should I do now?". It picks the
 * thing worth doing (lib/whats-next.ts), says why in a sentence, offers
 * Focus and Open, and shows what comes after. Your companion lives here
 * too: it sits beside the pick, hops when you finish something and says how
 * its perk pays for the pick. "Something else" steps through the other
 * suggestions; Ask hands the list to the assistant for a real plan.
 */
export function WhatsNext({ className }: { className?: string }) {
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { items: planEntries } = usePlan();
  const r = useRewards();
  const [widgets] = useDashboardWidgets();
  const reduce = useReducedMotion();
  const tz = timezone ?? "America/New_York";

  // A minute clock, so "in 40 min" stays true while the page is open.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const { picks, now } = useMemo(() => {
    const now = DateTime.now().setZone(tz);
    const today = now.toISODate();
    const planned = new Map(planEntries.filter((p) => p.plannedFor === today).sort((a, b) => a.position - b.position).map((p, i) => [`${p.kind}:${p.id}`, i]));
    const cands: NextCandidate[] = [];
    for (const a of assignments) {
      if (a.hidden || a.status === "excused" || a.status === "completed" || a.submittedAt) continue;
      cands.push({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: friendlyCourseName(a.course.courseCode, a.course.name),
        color: a.course.color,
        due: a.dueAt ? Date.parse(a.dueAt) : null,
        how: primarySubmissionType(a.submissionTypes)?.label ?? null,
        turnIn: a.submissionTypes.some((t) => t.startsWith("online_")),
        starred: a.starred,
        priority: a.priority,
        estimate: a.estimateMinutes ?? null,
        missing: isMissingLike(a),
        planned: planned.get(`assignment:${a.id}`) ?? null,
      });
    }
    for (const t of tasks) {
      if (t.completed) continue;
      const due = t.dueAt ? Date.parse(t.dueAt) : null;
      cands.push({
        kind: "task",
        id: t.id,
        title: t.title,
        course: null,
        color: null,
        due,
        how: "Your task",
        turnIn: false,
        starred: t.starred,
        priority: t.priority,
        estimate: t.estimateMinutes,
        missing: due !== null && due < now.startOf("day").toMillis(),
        planned: planned.get(`task:${t.id}`) ?? null,
      });
    }
    return { picks: rankNext(cands, now), now };
  }, [assignments, tasks, planEntries, tz, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Something else" moves this; when the pick is finished it falls back
  // to the best one left.
  const [chosen, setChosen] = useState<string | null>(null);
  const key = (p: NextPick) => `${p.item.kind}:${p.item.id}`;
  const at = Math.max(0, picks.findIndex((p) => key(p) === chosen));
  const pick = picks[at] ?? null;
  const after = picks.filter((_, i) => i !== at).slice(0, 2);
  const another = () => picks.length > 1 && setChosen(key(picks[(at + 1) % picks.length]));

  // The companion: hops when anything is finished, a pat gets hearts, and
  // the gems its perk pays float up from it.
  const c = r.companion && r.progress && !r.shared && r.enabled && widgets.companion ? r.companion : null;
  const p = r.progress;
  const art = useRef<HTMLButtonElement>(null);
  const seen = useRef<number | null>(null);
  const [pops, setPops] = useState<{ id: number; gems: number }[]>([]);
  const [hearts, setHearts] = useState<number[]>([]);
  const gemsToday = c?.gems.today ?? 0;
  useEffect(() => {
    if (seen.current !== null && gemsToday > seen.current) {
      const gems = gemsToday - seen.current;
      const id = Date.now();
      setPops((x) => [...x.slice(-2), { id, gems }]);
      setTimeout(() => setPops((x) => x.filter((g) => g.id !== id)), 2200);
    }
    seen.current = gemsToday;
  }, [gemsToday]);
  useEffect(() => {
    const hop = () => art.current?.animate([{ transform: "translateY(0)" }, { transform: "translateY(-14%) scale(1.06)" }, { transform: "translateY(0)" }], { duration: 520, easing: "cubic-bezier(.2,1.5,.4,1)" });
    window.addEventListener("docket:xp", hop);
    return () => window.removeEventListener("docket:xp", hop);
  }, []);
  const pat = () => {
    art.current?.animate([{ transform: "rotate(0)" }, { transform: "rotate(-8deg) scale(1.05)" }, { transform: "rotate(8deg) scale(1.05)" }, { transform: "rotate(0)" }], { duration: 560, easing: "ease-in-out" });
    const id = Date.now();
    setHearts((h) => [...h.slice(-3), id]);
    setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1400);
  };
  const petName = c ? (itemById(c.id)?.name ?? "Your companion") : null;
  const nudge =
    c && p
      ? perkNudge({
          species: PETS[c.id].species,
          stage: c.stage,
          perk: c.level ? c.perk.short[c.level - 1] : c.perk.short[0],
          toHatch: c.next ? Math.max(0, c.next.at - c.since) : 0,
          streak: p.streak,
          streakAtRisk: p.streakAtRisk,
          todayDone: p.todayDone,
          hour: now.hour,
          pick: pick && pick.item.due !== null ? { assignment: pick.item.kind === "assignment", days: Math.round(DateTime.fromMillis(pick.item.due, { zone: tz }).startOf("day").diff(now.startOf("day"), "days").days) } : null,
        })
      : null;

  const open = (x: NextCandidate) => (x.kind === "assignment" ? openAssignment(x.id) : openTask(x.id));
  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, y: 8, filter: "blur(6px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, exit: { opacity: 0, y: -6, filter: "blur(4px)" } };

  const tile = c ? (
    <div className="relative shrink-0">
      <button ref={art} type="button" onClick={pat} aria-label={`Pat ${petName}`} title={c.perkLine} className="next-tile grid size-14 place-items-center rounded-[var(--r-md)] transition-transform active:scale-95">
        <Pet id={c.id} stage={c.stage} mood={c.mood} className="size-11" />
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
  ) : (
    <span aria-hidden className="next-tile grid size-14 shrink-0 place-items-center rounded-[var(--r-md)]" style={{ color: pick?.item.color ?? "var(--accent)" }}>
      {pick ? pick.item.kind === "task" ? <Check className="size-6" /> : <BookOpen className="size-6" /> : <Sparkles className="size-6" />}
    </span>
  );

  // Compact on purpose (Rishaan, Nov 29): one row for the pick and its
  // buttons, one line of why, one line of what's after, so this week's
  // list is still on screen below it.
  return (
    <section
      data-tour="up-next"
      aria-label="What's next"
      className={cn("whats-next glass @container/next relative isolate overflow-hidden rounded-[var(--r-lg)] px-4 py-3.5 sm:px-5", className)}
      style={{ ["--next-tint" as string]: pick?.item.color ?? "var(--accent)" }}
    >
      {/* A soft wash of the class color, so the card quietly says which class it is. */}
      <span aria-hidden className="next-wash pointer-events-none absolute -left-20 -top-28 -z-10 size-64 rounded-full" />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={pick ? key(pick) : "clear"} {...swap} transition={{ duration: 0.24, ease: CALM_EASE }}>
          <div className="flex items-start gap-3.5">
            {tile}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-x-2 text-[13px] text-foreground-muted">
                <span className="flex shrink-0 items-center gap-1 font-semibold text-foreground">
                  <Sparkles className="size-3.5 text-accent" />
                  What&apos;s next
                </span>
                {pick && (
                  <>
                    <span aria-hidden className="text-foreground-subtle @max-[30rem]/next:hidden">·</span>
                    <span aria-hidden className="size-2 shrink-0 rounded-full @max-[30rem]/next:hidden" style={{ background: pick.item.color ?? "var(--foreground-subtle)" }} />
                    <span className="min-w-0 truncate @max-[30rem]/next:hidden">{pick.item.course ?? "Your task"}</span>
                    {pick.when && <span title={dueLine(pick.item, now)} className={cn("t-num shrink-0 rounded-full px-2 py-px text-[12px] font-semibold", TONE[pick.tone])}>{pick.when}</span>}
                  </>
                )}
                <span className="ml-auto flex shrink-0 items-center">
                  {picks.length > 1 && (
                    <button type="button" onClick={another} className="lg-hit flex h-7 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground" title="Show another suggestion" aria-label="Something else">
                      <RefreshCw className="size-3.5" />
                      <span className="max-[52rem]:hidden">Something else</span>
                    </button>
                  )}
                  <button type="button" onClick={() => askDocket(askPrompt(picks))} className="flex h-7 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-accent transition-colors hover:bg-accent/10" title="Ask Docket for a plan">
                    <Sparkles className="size-3.5" />
                    <span className="@max-[30rem]/next:sr-only">Ask</span>
                  </button>
                </span>
              </div>

              {pick ? (
                <div className="mt-1 flex flex-col gap-2.5 @min-[36rem]/next:flex-row @min-[36rem]/next:items-center @min-[36rem]/next:gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="t-title3 truncate text-foreground">
                      <button type="button" onClick={() => open(pick.item)} className="max-w-full truncate text-left hover:underline hover:decoration-foreground-subtle hover:underline-offset-4" title={pick.item.title}>
                        {pick.item.title}
                      </button>
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug text-foreground-muted">
                      <span className="font-medium text-foreground @min-[30rem]/next:hidden">{pick.item.course ?? "Your task"} · </span>
                      {pick.reason}
                      {nudge && <> <span className="font-medium text-foreground">{petName}:</span> {nudge}</>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => openFocusRoom(pick.item.kind, pick.item.id)} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-accent-foreground">
                      <Clock className="size-4" /> Focus
                    </button>
                    <button type="button" onClick={() => open(pick.item)} className="glass-control group flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-semibold text-foreground">
                      {pick.item.turnIn ? "Turn it in" : "Open"}
                      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="min-w-0 flex-1 text-[14px] leading-snug text-foreground-muted">
                    <span className="font-semibold text-foreground">You&apos;re all clear.</span> Nothing is due in the next two weeks.{nudge ? ` ${petName}: ${nudge}` : ""}
                  </p>
                  <button type="button" onClick={() => openUi("new-task")} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
                    <Plus className="size-4" /> Add a task
                  </button>
                </div>
              )}
            </div>
          </div>

          {after.length > 0 && (
            <div className="mt-3 flex min-w-0 items-center gap-1 border-t border-[var(--lg-hairline,var(--hairline))] pt-2.5 text-[13px]">
              <span className="shrink-0 pl-0.5 pr-1.5 font-medium text-foreground-subtle">Then</span>
              {after.map((x, i) => (
                <button key={key(x)} type="button" onClick={() => setChosen(key(x))} className={cn("flex min-w-0 items-center gap-1.5 rounded-full px-2 py-1 text-left transition-colors hover:bg-overlay-hover", i > 0 && "max-sm:hidden")} title={x.reason}>
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: x.item.color ?? "var(--foreground-subtle)" }} />
                  <span className="min-w-0 truncate font-medium text-foreground">{x.item.title}</span>
                  <span className={cn("t-num shrink-0", x.tone === "danger" ? "text-danger" : x.tone === "warning" ? "text-warning" : "text-foreground-subtle")}>{x.when}</span>
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
