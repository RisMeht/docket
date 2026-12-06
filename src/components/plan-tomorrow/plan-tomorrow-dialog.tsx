"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useUiEvent } from "@/lib/ui-bus";
import { useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, ArrowRight, ArrowLeft, Check, X, Clock } from "@/components/icons";
import { mutate as globalMutate } from "swr";
import { saveDayPlan } from "@/lib/plan";
import { TonightFlow, TONIGHT_STEPS } from "@/components/plan-tomorrow/plan-tonight";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AnimatedCheckToggle } from "@/components/motion/animated-icons";
import { useAssignmentActions, useMe, useTasks } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Item = { kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string; late?: boolean; time?: string | null; due?: DateTime | null; estimate?: number | null };

const STEPS = [
  { key: "wrap-up", label: "Wrap up today" },
  { key: "plan", label: "Plan tomorrow" },
] as const;
type Step = (typeof STEPS)[number]["key"] | "done";
const EASE = CALM_EASE;

/** "Plan tonight" until 9 PM, then "Plan tomorrow". The window switches
 * between the two either way, and also opens through the UI bus
 * ("plan-tonight", "plan-tomorrow"). `headless` mounts only the window, for
 * pages that open it from a menu instead of this button. */
export function PlanTomorrowTrigger({ headless = false }: { headless?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<{ mode: Mode; key: number } | null>(null);
  function show(mode: Mode) {
    setSession((previous) => ({ mode, key: (previous?.key ?? 0) + 1 }));
    setOpen(true);
  }
  const [late] = useState(() => new Date().getHours() >= 21);
  useUiEvent("plan-tomorrow", () => show("tomorrow"));
  useUiEvent("plan-tonight", () => show("tonight"));
  const mode: Mode = late ? "tomorrow" : "tonight";
  return (
    <>
      {!headless && <button
        onClick={() => show(mode)}
        className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-foreground transition-colors hover:text-accent"
      >
        {mode === "tonight" ? <Clock className="size-3.5" /> : <Moon className="size-3.5" />} {mode === "tonight" ? "Plan tonight" : "Plan tomorrow"}
      </button>}
      {session && <PlanTomorrowDialog key={session.key} initialMode={session.mode} open={open} onOpenChange={setOpen} />}
    </>
  );
}

type Mode = "tonight" | "tomorrow";

function PlanTomorrowDialog({ open, onOpenChange, initialMode }: { open: boolean; onOpenChange: (v: boolean) => void; initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [tonightStep, setTonightStep] = useState(0);
  const { assignments, timezone, toggleComplete, update } = useAssignmentActions({ excludeHidden: true });
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();
  const [step, setStep] = useState<Step>("wrap-up");
  const [dir, setDir] = useState(1);
  // Things you tick off here stay on screen (checked) for the rest of the session.
  const [sessionDone, setSessionDone] = useState<Map<string, Item>>(new Map());
  const [picked, setPicked] = useState<string[] | null>(null);
  const [estimates, setEstimates] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const tz = timezone ?? "America/New_York";
  const [now] = useState(() => DateTime.now());
  const today = now.setZone(tz);
  const tomorrow = today.plus({ days: 1 });
  const weekAgo = today.startOf("day").minus({ days: 7 });

  // Canvas may not have synced since you turned things in. Opening the plan
  // asks for a fresh sync (if the last one is over 20 minutes old); the lists
  // below are live, so anything you've handed in drops off by itself.
  // Quietly, with no toasts: accounts linked through the browser extension
  // sync from the extension, so they're skipped.
  const asked = useRef(false);
  const conn = me?.canvasConnection as ({ lastSyncedAt?: string | null; connectionSource?: string | null } | null | undefined);
  const canSync = !!conn && conn.connectionSource !== "extension";
  const lastSync = conn?.lastSyncedAt ?? null;
  useEffect(() => {
    if (!open || !me || asked.current) return;
    asked.current = true;
    if (!canSync || (lastSync && Date.now() - new Date(lastSync).getTime() < 20 * 60_000)) return;
    void fetch("/api/canvas/sync", { method: "POST" })
      .then((r) => { if (r.ok) { void globalMutate("/api/assignments"); void globalMutate("/api/auth/me"); } })
      .catch(() => {});
  }, [open, me, canSync, lastSync]);

  const keyOf = (i: { kind: Item["kind"]; id: string }) => `${i.kind}:${i.id}`;
  const due = (iso: string | null | undefined, utc = false) => (iso ? DateTime.fromISO(iso, utc ? { zone: "utc" } : undefined).setZone(tz) : null);
  const open_ = (status: string) => status !== "completed" && status !== "excused";

  // Everything still open, live (never a snapshot taken when the window opened).
  const all = useMemo(() => {
    const a: Item[] = assignments
      .filter((x) => open_(x.status))
      .map((x) => {
        const d = due(x.dueAt, true);
        return { kind: "assignment" as const, id: x.id, title: x.name, course: x.course.courseCode ?? x.course.name, color: x.course.color, due: d, late: x.status === "missing" || x.status === "overdue", time: d ? d.toFormat("h:mm a") : null, estimate: x.estimateMinutes ?? null };
      });
    const t: Item[] = tasks
      .filter((x) => !x.completed)
      .map((x) => {
        const d = due(x.dueAt);
        return { kind: "task" as const, id: x.id, title: x.title, course: null, color: "var(--accent)", due: d, late: !!d && d < today.startOf("day"), time: d ? d.toFormat("h:mm a") : null, estimate: x.estimateMinutes ?? null };
      });
    return [...a, ...t].sort((x, y) => (x.due?.toMillis() ?? Infinity) - (y.due?.toMillis() ?? Infinity));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, tasks, tz]);

  // Step 1: due today, plus late work from the past week (older missing
  // work lives on the Missing tab, not in tonight's wrap-up).
  const wrapLive = all.filter((i) => i.due && (i.due.hasSame(today, "day") || (i.late && i.due >= weekAgo)));
  const olderLate = all.filter((i) => i.late && i.due && i.due < weekAgo).length;
  const wrapList = [...wrapLive, ...[...sessionDone.values()].filter((i) => !wrapLive.some((w) => keyOf(w) === keyOf(i)))];
  const dueTodayLeft = wrapList.filter((i) => !i.late);
  const lateLeft = wrapList.filter((i) => i.late);
  const wrapped = sessionDone.size;

  // Step 2: what tomorrow looks like.
  const dueTomorrow = all.filter((i) => i.due?.hasSame(tomorrow, "day") && !sessionDone.has(keyOf(i)));
  const leftToday = wrapLive.filter((i) => !i.late && !sessionDone.has(keyOf(i)));
  const catchUp = wrapLive.filter((i) => i.late && !sessionDone.has(keyOf(i)));
  const getAhead = all.filter((i) => i.due && i.due > tomorrow.endOf("day") && i.due <= tomorrow.plus({ days: 2 }).endOf("day"));
  const pool = [...dueTomorrow, ...leftToday, ...catchUp, ...getAhead];
  const byKey = new Map(pool.map((i) => [keyOf(i), i]));
  // Pre-picked, in order: what's due tomorrow, what's left from today, then
  // the two most recent late things. Five at most, so it's a real plan.
  const suggested = [...dueTomorrow, ...leftToday, ...[...catchUp].reverse().slice(0, 2)].slice(0, 5).map(keyOf);
  const order = (picked ?? suggested).filter((k) => byKey.has(k));
  const minutesOf = (i: Item) => estimates[keyOf(i)] ?? i.estimate ?? 30;
  const plannedMinutes = order.reduce((n, k) => n + minutesOf(byKey.get(k)!), 0);
  const guessed = order.some((k) => estimates[k] === undefined && byKey.get(k)!.estimate == null);
  const load = order.length === 0 ? "Free day" : plannedMinutes <= 60 ? "Light day" : plannedMinutes <= 150 ? "Steady day" : "Busy day";

  function go(next: Step) {
    const steps: Step[] = ["wrap-up", "plan", "done"];
    setDir(steps.indexOf(next) >= steps.indexOf(step) ? 1 : -1);
    setStep(next);
  }

  async function markDone(item: Item) {
    setSessionDone((cur) => new Map(cur).set(keyOf(item), item));
    if (item.kind === "assignment") toggleComplete(item.id, true);
    else {
      await fetch(`/api/tasks/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed: true }) });
      mutateTasks();
    }
  }

  function togglePick(k: string) {
    setPicked((cur) => {
      const base = cur ?? suggested;
      return base.includes(k) ? base.filter((x) => x !== k) : [...base, k];
    });
  }

  const STEPS_MIN = [15, 30, 45, 60, 90, 120];
  function cycleEstimate(i: Item) {
    const cur = minutesOf(i);
    const next = STEPS_MIN[(STEPS_MIN.findIndex((m) => m >= cur) + 1) % STEPS_MIN.length] ?? 30;
    setEstimates((e) => ({ ...e, [keyOf(i)]: next }));
  }

  async function finish() {
    setSaving(true);
    await saveDayPlan(tomorrow.toISODate()!, order.map((k) => { const [kind, id] = k.split(":") as ["assignment" | "task", string]; return { kind, id }; })).catch(() => {});
    void globalMutate("/api/plan");
    // Save any times you set, so tomorrow's plan shows them too.
    for (const [k, minutes] of Object.entries(estimates)) {
      const [kind, id] = k.split(":");
      if (kind === "assignment") void update(id, { estimateMinutes: minutes });
      else void fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estimateMinutes: minutes }) });
    }
    mutateTasks();
    setSaving(false);
    go("done");
  }

  const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);

  const stepIndex = step === "done" ? 2 : STEPS.findIndex((s) => s.key === step);
  const heading =
    step === "wrap-up"
      ? { eyebrow: "Step 1 of 2", title: "Wrap up today", sub: wrapList.length ? "Tick off anything you finished, so tomorrow starts clean." : "Nothing left from today." }
      : step === "plan"
        ? { eyebrow: "Step 2 of 2", title: `Plan ${tomorrow.toFormat("cccc")}`, sub: "Pick what you'll do, in order. Tap a time to change it." }
        : { eyebrow: "All set", title: `${tomorrow.toFormat("cccc")} is planned`, sub: order.length ? `${order.length} ${order.length === 1 ? "thing" : "things"}, about ${fmt(plannedMinutes)}.` : "Nothing planned. Enjoy the free day." };

  const row = (item: Item, opts: { pickable?: boolean } = {}) => {
    const k = keyOf(item);
    const n = order.indexOf(k);
    const on = n !== -1;
    return (
      <li key={k} className="flex items-center gap-3 border-b border-border px-3 py-2.5 last:border-b-0">
        {opts.pickable && (
          <button type="button" onClick={() => togglePick(k)} aria-pressed={on} aria-label={on ? "Remove from plan" : "Add to plan"} className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold transition-[background-color,color,border-color] duration-200", on ? "bg-accent text-accent-foreground" : "border border-dashed border-border-strong text-foreground-subtle hover:border-accent hover:text-accent")}>
            {on ? n + 1 : "+"}
          </button>
        )}
        <ItemText item={item} />
        {item.time && <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{item.due?.hasSame(tomorrow, "day") || item.due?.hasSame(today, "day") ? item.time : item.due?.toFormat("ccc")}</span>}
        {opts.pickable && on && (
          <button type="button" onClick={() => cycleEstimate(item)} title="Tap to change the time" className="shrink-0 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground hover:bg-overlay-hover-strong">
            {estimates[k] === undefined && item.estimate == null ? "~" : ""}{fmt(minutesOf(item))}
          </button>
        )}
      </li>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showClose={false} className="flex h-[min(660px,calc(100dvh-2rem))] max-w-[880px] flex-col gap-0 overflow-hidden p-0 md:flex-row">
        <aside className="plan-night relative flex shrink-0 flex-col overflow-hidden px-5 pb-4 pt-5 text-white md:w-[250px] md:px-6 md:pb-6 md:pt-7">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} aria-hidden className="plan-star absolute rounded-full bg-white" style={{ left: `${(i * 37 + 11) % 100}%`, top: `${(i * 53 + 7) % 92}%`, width: i % 3 ? 1.5 : 2.5, height: i % 3 ? 1.5 : 2.5, animationDelay: `${(i % 5) * 0.7}s` }} />
          ))}
          <motion.span aria-hidden className="plan-moon absolute right-5 top-5 size-10 rounded-full md:right-auto md:left-6 md:top-7 md:size-12" animate={{ scale: step === "done" ? 1.12 : 1, y: step === "done" ? -2 : 0 }} transition={{ duration: 0.9, ease: EASE }} />
          <div className="relative md:mt-20">
            <p className="text-[12px] font-semibold text-white/60">{mode === "tonight" ? "Tonight" : "Planning"}</p>
            <p className="mt-0.5 text-[18px] font-semibold tracking-tight">{(mode === "tonight" ? today : tomorrow).toFormat("cccc, LLL d")}</p>
          </div>
          <div role="tablist" aria-label="What to plan" className="relative mt-4 grid grid-cols-2 rounded-full bg-white/10 p-1 text-[13px] font-semibold">
            {(["tonight", "tomorrow"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("h-8 rounded-full transition-colors duration-200", mode === m ? "bg-white text-[#1e1b4b]" : "text-white/75 hover:text-white")}>
                {m === "tonight" ? "Tonight" : "Tomorrow"}
              </button>
            ))}
          </div>
          <ol className="relative mt-4 flex gap-1.5 md:mt-6 md:flex-col md:gap-1">
            {(mode === "tonight" ? TONIGHT_STEPS : STEPS).map((s, i) => {
              const idx = mode === "tonight" ? tonightStep : stepIndex;
              const state = idx > i ? "done" : idx === i ? "current" : "next";
              return (
                <li key={s.key} className="min-w-0 flex-1 md:flex-none">
                  <div className={cn("flex items-center gap-2.5 rounded-[12px] px-2 py-1.5 transition-colors duration-300 md:py-2", state === "current" ? "bg-white/14" : "bg-transparent")}>
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-[background-color,color] duration-300", state === "done" ? "bg-white text-[#1e1b4b]" : state === "current" ? "bg-white/90 text-[#1e1b4b]" : "bg-white/12 text-white/70")}>
                      {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={cn("truncate text-[13px] font-medium transition-colors", state === "next" ? "text-white/60" : "text-white")}>{s.label}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          {mode === "tomorrow" && step !== "wrap-up" && (
            <div className="relative mt-auto hidden rounded-[16px] bg-white/10 p-3.5 md:block">
              <p className="text-[12px] font-semibold text-white/60">{load}</p>
              <p className="text-[24px] font-bold tabular-nums tracking-tight">{order.length ? `${guessed ? "~" : ""}${fmt(plannedMinutes)}` : "0m"}</p>
              <p className="text-[12px] text-white/60">{order.length} planned</p>
            </div>
          )}
        </aside>

        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <button onClick={() => onOpenChange(false)} aria-label="Close" className="absolute right-4 top-4 z-10 flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
            <X className="size-4" />
          </button>

          {mode === "tonight" ? (
            <TonightFlow onStep={setTonightStep} onClose={() => onOpenChange(false)} />
          ) : (
          <>
          <div className="shrink-0 px-6 pb-3 pt-6 sm:px-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
                <p className="text-[12px] font-semibold text-accent">{heading.eyebrow}</p>
                <DialogTitle className="mt-1 text-[24px] font-semibold tracking-[-0.015em]">{heading.title}</DialogTitle>
                <p className="mt-1 text-[14px] text-foreground-muted">{heading.sub}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pb-4 pt-2 sm:px-7">
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div key={step} custom={dir} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
                {step === "wrap-up" && (wrapList.length === 0 ? (
                  <Empty icon={<Check className="size-5" />} text="You're all wrapped up for today." />
                ) : (
                  <div className="flex flex-col gap-5">
                    <Progress done={wrapped} total={wrapList.length} />
                    {[{ label: "Due today", items: dueTodayLeft }, { label: "Late from this week", items: lateLeft }].filter((g) => g.items.length > 0).map((g) => (
                      <div key={g.label}>
                        <GroupLabel label={g.label} count={g.items.length} />
                        <ul className="plan-list overflow-hidden rounded-[16px] border border-border">
                          {g.items.map((item) => {
                            const done = sessionDone.has(keyOf(item));
                            return (
                              <li key={keyOf(item)} className={cn("flex items-center gap-3 border-b border-border px-3.5 py-2.5 transition-[opacity,background-color] duration-300 last:border-b-0", done && "bg-success-soft/40 opacity-60")}>
                                <AnimatedCheckToggle done={done} onClick={() => !done && markDone(item)} />
                                <ItemText item={item} done={done} />
                                {item.time && <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{item.late ? item.due?.toFormat("ccc") : item.time}</span>}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                    {olderLate > 0 && (
                      <a href="/today?tab=missing" className="text-[13px] font-semibold text-accent hover:underline">{olderLate} older missing {olderLate === 1 ? "item" : "items"} on the Missing tab</a>
                    )}
                  </div>
                ))}

                {step === "plan" && (
                  <div className="flex flex-col gap-5">
                    {/* Phones: the time meter (the night rail shows it on wide screens). */}
                    <div className="flex items-center justify-between rounded-[16px] bg-accent-soft px-4 py-3 md:hidden">
                      <span className="text-[13px] font-semibold text-foreground">{load}</span>
                      <span className="text-[15px] font-bold tabular-nums text-foreground">{order.length ? `${guessed ? "~" : ""}${fmt(plannedMinutes)}` : "0m"} · {order.length} planned</span>
                    </div>
                    {pool.length === 0 ? (
                      <Empty icon={<Moon className="size-5" />} text="Nothing due tomorrow or left from today. A free day." />
                    ) : (
                      [
                        { label: `Due ${tomorrow.toFormat("cccc")}`, items: dueTomorrow },
                        { label: "Left from today", items: leftToday },
                        { label: "Catch up", items: catchUp },
                        { label: "Get ahead", items: getAhead },
                      ].filter((g) => g.items.length > 0).map((g) => (
                        <div key={g.label}>
                          <GroupLabel label={g.label} count={g.items.length} />
                          <ul className="plan-list overflow-hidden rounded-[16px] border border-border">{g.items.map((i) => row(i, { pickable: true }))}</ul>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {step === "done" && (
                  <div className="flex flex-col gap-4 pt-1">
                    {order.length > 0 ? (
                      <ol className="overflow-hidden rounded-[16px] border border-border">
                        {order.map((k, i) => {
                          const item = byKey.get(k)!;
                          return (
                            <motion.li key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: MOTION.content / 1000, delay: 0.06 * i, ease: EASE }} className="flex items-center gap-3 border-b border-border px-3.5 py-3 last:border-b-0">
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-semibold text-accent-foreground">{i + 1}</span>
                              <ItemText item={item} />
                              <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{fmt(minutesOf(item))}</span>
                            </motion.li>
                          );
                        })}
                      </ol>
                    ) : (
                      <Empty icon={<Moon className="size-5" />} text="Nothing planned for tomorrow." />
                    )}
                    <p className="text-[13px] text-foreground-subtle">
                      {wrapped > 0 ? `You wrapped up ${wrapped} ${wrapped === 1 ? "thing" : "things"} tonight. ` : ""}
                      Tomorrow, this is your plan on Today.
                    </p>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <footer className="flex shrink-0 items-center gap-2 border-t border-border px-6 py-3.5 sm:px-7">
            {step === "plan" && (
              <button onClick={() => go("wrap-up")} className="flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                <ArrowLeft className="size-4" /> Back
              </button>
            )}
            <span className="flex-1" />
            <button
              onClick={() => (step === "wrap-up" ? go("plan") : step === "plan" ? finish() : onOpenChange(false))}
              disabled={saving}
              className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.97]"
            >
              {step === "plan" ? (order.length ? `Plan ${order.length} for ${tomorrow.toFormat("ccc")}` : "Skip") : step === "done" ? "Good night" : "Next"}
              {step === "done" ? <Moon className="size-4" /> : step === "plan" ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
            </button>
          </footer>
          </>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? done / total : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
        <div className="h-full rounded-full bg-success transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ width: `${Math.max(pct * 100, done ? 4 : 0)}%` }} />
      </div>
      <span className="shrink-0 text-[13px] font-medium tabular-nums text-foreground-muted">
        {done} of {total} done
      </span>
    </div>
  );
}

function GroupLabel({ label, count }: { label: string; count: number }) {
  return (
    <p className="mb-2 flex items-baseline gap-1.5 px-0.5 text-[12px] font-semibold text-foreground">
      {label}
      <span className="font-medium tabular-nums text-foreground-subtle">{count}</span>
    </p>
  );
}

function ItemText({ item, done }: { item: Item; done?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className={cn("block truncate text-[14px] font-medium text-foreground", done && "text-foreground-subtle line-through")}>{item.title}</span>
      <span className="flex items-center gap-1.5 text-[12px] text-foreground-subtle">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
        <span className="truncate">{item.course ?? "Task"}</span>
      </span>
    </span>
  );
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <span className="flex size-11 items-center justify-center text-accent">{icon}</span>
      <p className="text-[14px] text-foreground-muted">{text}</p>
    </div>
  );
}
