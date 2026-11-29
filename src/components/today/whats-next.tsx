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
      <button ref={art} type="button" onClick={pat} aria-label={`Pat ${petName}`} title={c.perkLine} className="next-tile grid size-16 place-items-center rounded-[22px] transition-transform active:scale-95 sm:size-[76px]">
        <Pet id={c.id} stage={c.stage} mood={c.mood} className="size-[54px] sm:size-16" />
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
    <span aria-hidden className="next-tile grid size-16 shrink-0 place-items-center rounded-[22px] sm:size-[76px]" style={{ color: pick?.item.color ?? "var(--accent)" }}>
      {pick ? pick.item.kind === "task" ? <Check className="size-7" /> : <BookOpen className="size-7" /> : <Sparkles className="size-7" />}
    </span>
  );

  return (
    <section
      data-tour="up-next"
      aria-label="What's next"
      className={cn("whats-next glass @container/next relative isolate overflow-hidden rounded-[var(--radius-xl)] p-4 sm:p-5", className)}
      style={{ ["--next-tint" as string]: pick?.item.color ?? "var(--accent)" }}
    >
      {/* A soft wash of the class color, so the card quietly says which class it is. */}
      <span aria-hidden className="next-wash pointer-events-none absolute -left-16 -top-24 -z-10 size-72 rounded-full" />

      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-accent" />
        <h2 className="text-[13px] font-semibold tracking-[-0.005em] text-foreground">What&apos;s next</h2>
        {picks.length > 1 && <span className="text-[12px] font-medium tabular-nums text-foreground-subtle">{at + 1} of {picks.length}</span>}
        <span className="ml-auto flex items-center gap-1">
          {picks.length > 1 && (
            <button type="button" onClick={another} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground" title="Show another suggestion">
              <RefreshCw className="size-3.5" />
              <span className="max-sm:hidden">Something else</span>
            </button>
          )}
          <button type="button" onClick={() => askDocket(askPrompt(picks))} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent/10" title="Ask Docket for a plan">
            <Sparkles className="size-3.5" />
            Ask
          </button>
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={pick ? key(pick) : "clear"} {...swap} transition={{ duration: 0.26, ease: CALM_EASE }}>
          {pick ? (
            <>
              <div className="mt-3 flex items-start gap-4">
                {tile}
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-foreground-muted">
                    {pick.item.course ? (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: pick.item.color ?? "var(--accent)" }} />
                        <span className="truncate font-medium">{pick.item.course}</span>
                      </span>
                    ) : (
                      <span className="font-medium">Your task</span>
                    )}
                    {pick.when && <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums", TONE[pick.tone])}>{pick.when}</span>}
                  </div>
                  <h3 className="mt-1 text-balance text-[21px] font-semibold leading-[1.2] tracking-[-0.022em] text-foreground [overflow-wrap:anywhere] sm:text-[25px]">
                    <button type="button" onClick={() => open(pick.item)} className="text-left hover:underline hover:decoration-foreground-subtle hover:underline-offset-4">
                      {pick.item.title}
                    </button>
                  </h3>
                  <p className="mt-1 text-[14px] text-foreground-muted">
                    {dueLine(pick.item, now)}
                    {pick.item.how && pick.item.kind === "assignment" && <> · {pick.item.how}</>}
                  </p>
                </div>
              </div>

              {/* Why this one, in one sentence, and the companion's take. */}
              <div className="next-why mt-4 rounded-[18px] px-4 py-3">
                <p className="text-[15px] leading-snug text-foreground">{pick.reason}</p>
                {nudge && (
                  <p className="mt-1 text-[13px] leading-snug text-foreground-muted">
                    <span className="font-semibold text-foreground">{petName}:</span> {nudge}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openFocusRoom(pick.item.kind, pick.item.id)} className="glass-tint group flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
                  <Clock className="size-4" /> Start focus
                </button>
                <button type="button" onClick={() => open(pick.item)} className="glass-control group flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground">
                  {pick.item.turnIn ? "Turn it in" : "Open"}
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
                {c && c.level > 0 && (
                  <span className="ml-auto flex items-center gap-1.5 text-[13px] text-foreground-muted max-sm:hidden" title={c.perkLine}>
                    <Gem className="size-4" />
                    <span>
                      <span className="font-semibold tabular-nums text-foreground">{c.gems.today}</span> today
                    </span>
                  </span>
                )}
              </div>

              {after.length > 0 && (
                <div className="mt-4 border-t border-[var(--hairline)] pt-3">
                  <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle">After that</p>
                  <div className="mt-1.5 grid gap-1 @min-[34rem]/next:grid-cols-2">
                    {after.map((x) => (
                      <button key={key(x)} type="button" onClick={() => setChosen(key(x))} className="flex min-w-0 items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-overlay-hover" title={x.reason}>
                        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: x.item.color ?? "var(--foreground-subtle)" }} />
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{x.item.title}</span>
                        <span className={cn("shrink-0 text-[12px] font-medium tabular-nums", x.tone === "danger" ? "text-danger" : x.tone === "warning" ? "text-warning" : "text-foreground-subtle")}>{x.when}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="mt-3 flex items-center gap-4">
              {tile}
              <div className="min-w-0 flex-1">
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-foreground">You&apos;re all clear</h3>
                <p className="mt-0.5 text-[14px] leading-snug text-foreground-muted">
                  Nothing is due in the next two weeks.{nudge ? ` ${petName}: ${nudge}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => openUi("new-task")} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
                    <Plus className="size-4" /> Add a task
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
