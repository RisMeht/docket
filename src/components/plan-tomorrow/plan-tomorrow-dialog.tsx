"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useUiEvent } from "@/lib/ui-bus";
import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, ArrowRight, ArrowLeft, Star, Check, Sparkles, X, Clock } from "@/components/icons";
import { mutate as globalMutate } from "swr";
import { saveDayPlan } from "@/lib/plan";
import { TonightFlow, TONIGHT_STEPS } from "@/components/plan-tomorrow/plan-tonight";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AnimatedCheckToggle } from "@/components/motion/animated-icons";
import { useAssignmentActions, useTasks } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Item = { kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string; late?: boolean; time?: string | null };

const STEPS = [
  { key: "wrap-up", label: "Wrap up" },
  { key: "preview", label: "Tomorrow" },
  { key: "focus", label: "Focus" },
] as const;
type Step = (typeof STEPS)[number]["key"] | "done";
const EASE = CALM_EASE;

/** "Plan tonight" until 9 PM, then "Plan tomorrow". The window switches
 * between the two either way. */
export function PlanTomorrowTrigger() {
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
      <button
        onClick={() => show(mode)}
        className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-foreground transition-colors hover:text-accent"
      >
        {mode === "tonight" ? <Clock className="size-3.5" /> : <Moon className="size-3.5" />} {mode === "tonight" ? "Plan tonight" : "Plan tomorrow"}
      </button>
      {session && <PlanTomorrowDialog key={session.key} initialMode={session.mode} open={open} onOpenChange={setOpen} />}
    </>
  );
}

type Mode = "tonight" | "tomorrow";

function PlanTomorrowDialog({ open, onOpenChange, initialMode }: { open: boolean; onOpenChange: (v: boolean) => void; initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [tonightStep, setTonightStep] = useState(0);
  const { assignments, timezone, toggleComplete, toggleStar } = useAssignmentActions();
  const { tasks, mutate: mutateTasks } = useTasks();
  const [step, setStep] = useState<Step>("wrap-up");
  const [dir, setDir] = useState(1);
  const [focusIds, setFocusIds] = useState<string[]>([]);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const tz = timezone ?? "America/New_York";
  const [now] = useState(() => DateTime.now());
  const today = now.setZone(tz);
  const tomorrow = today.plus({ days: 1 });

  const asItem = (kind: Item["kind"], id: string, title: string, course: string | null, color: string, extra: Partial<Item> = {}): Item => ({ kind, id, title, course, color, ...extra });
  const timeOf = (iso: string | null | undefined, zone?: string) => (iso ? DateTime.fromISO(iso, zone ? { zone } : undefined).setZone(tz).toFormat("h:mm a") : null);

  const loaded = assignments.length > 0;
  // Frozen when the sheet opens, so ticking things off doesn't make rows jump away.
  const todayLeftover: Item[] = useMemo(() => {
    const a = assignments
      .filter((x) => x.status === "due_today" || x.status === "overdue" || x.status === "missing")
      .map((x) => asItem("assignment", x.id, x.name, x.course.courseCode ?? x.course.name, x.course.color, { late: x.status !== "due_today" }));
    const t = tasks
      .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz) <= today.endOf("day"))
      .map((x) => asItem("task", x.id, x.title, null, "var(--accent)", { late: DateTime.fromISO(x.dueAt!).setZone(tz) < today.startOf("day") }));
    // Today's first, then anything overdue.
    return [...a, ...t].sort((x, y) => Number(x.late ?? false) - Number(y.late ?? false));
    // Frozen while open (ticking items off mustn't reshuffle the list), but
    // computed again once assignments have actually loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loaded]);

  const weekDays = useMemo(() => {
    const days: { date: DateTime; items: Item[] }[] = [];
    for (let offset = 1; offset <= 7; offset++) {
      const date = today.plus({ days: offset });
      const a = assignments
        .filter((x) => x.status !== "completed" && x.status !== "excused" && x.dueAt && DateTime.fromISO(x.dueAt, { zone: "utc" }).setZone(tz).hasSame(date, "day"))
        .map((x) => asItem("assignment", x.id, x.name, x.course.courseCode ?? x.course.name, x.course.color, { time: timeOf(x.dueAt, "utc") }));
      const t = tasks
        .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz).hasSame(date, "day"))
        .map((x) => asItem("task", x.id, x.title, null, "var(--accent)", { time: timeOf(x.dueAt) }));
      days.push({ date, items: [...a, ...t] });
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, tasks, tz]);

  const tomorrowItems = weekDays[0]?.items ?? [];
  const busiest = Math.max(1, ...weekDays.map((d) => d.items.length));
  const candidates = useMemo(() => {
    const seen = new Set<string>();
    return [...todayLeftover.filter((i) => !doneIds.has(`${i.kind}:${i.id}`)), ...weekDays.flatMap((d) => d.items)].filter((i) => {
      const k = `${i.kind}:${i.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [todayLeftover, weekDays, doneIds]);
  const focusItems = focusIds.map((k) => candidates.find((i) => `${i.kind}:${i.id}` === k)).filter(Boolean) as Item[];

  function go(next: Step) {
    const order: Step[] = ["wrap-up", "preview", "focus", "done"];
    setDir(order.indexOf(next) >= order.indexOf(step) ? 1 : -1);
    setStep(next);
  }

  function handleOpenChange(v: boolean) {
    // Retain all content through the close. A new session resets on next open.
    onOpenChange(v);
  }

  async function markDone(item: Item) {
    const key = `${item.kind}:${item.id}`;
    setDoneIds((cur) => new Set(cur).add(key));
    if (item.kind === "assignment") toggleComplete(item.id, true);
    else {
      await fetch(`/api/tasks/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed: true }) });
      mutateTasks();
    }
  }

  function toggleFocus(key: string) {
    setFocusIds((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : cur.length < 3 ? [...cur, key] : cur));
  }

  async function finish() {
    setSaving(true);
    // Tomorrow's picks become tomorrow's plan on Today, in this order.
    await saveDayPlan(
      tomorrow.toISODate()!,
      focusIds.map((k) => {
        const [kind, id] = k.split(":") as ["assignment" | "task", string];
        return { kind, id };
      })
    ).catch(() => {});
    void globalMutate("/api/plan");
    for (const key of focusIds) {
      const [kind, id] = key.split(":");
      if (kind === "assignment") await toggleStar(id, true);
      else await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ starred: true }) });
    }
    mutateTasks();
    setSaving(false);
    go("done");
  }

  const stepIndex = step === "done" ? 3 : STEPS.findIndex((s) => s.key === step);
  const openLeft = todayLeftover.filter((i) => !doneIds.has(`${i.kind}:${i.id}`)).length;
  const wrapped = todayLeftover.length - openLeft;
  const dueTodayLeft = todayLeftover.filter((i) => !i.late);
  const lateLeft = todayLeftover.filter((i) => i.late);
  const load = tomorrowItems.length === 0 ? "Free day" : tomorrowItems.length <= 2 ? "Light day" : tomorrowItems.length <= 4 ? "Steady day" : "Busy day";
  const heading =
    step === "wrap-up"
      ? { eyebrow: "Step 1 of 3", title: "Wrap up today", sub: todayLeftover.length ? "Tick off anything you finished, so tomorrow starts clean." : "Nothing left from today." }
      : step === "preview"
        ? { eyebrow: "Step 2 of 3", title: `${tomorrow.toFormat("cccc")} at a glance`, sub: tomorrowItems.length ? `${tomorrowItems.length} due ${tomorrow.toFormat("cccc")} · ${load.toLowerCase()}` : `Nothing due ${tomorrow.toFormat("cccc")}.` }
        : step === "focus"
          ? { eyebrow: "Step 3 of 3", title: "Pick your top 3", sub: "They become tomorrow\u2019s plan on Today, and get starred." }
          : { eyebrow: "All set", title: `${tomorrow.toFormat("cccc")}'s set`, sub: "That's it for tonight." };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showClose={false} className="flex h-[min(640px,calc(100dvh-2rem))] max-w-[860px] flex-col gap-0 overflow-hidden p-0 md:flex-row">
        {/* Night rail: the evening ritual gets its own calm space, and the
            three steps read top to bottom so you always know where you are. */}
        <aside className="plan-night relative flex shrink-0 flex-col overflow-hidden px-5 pb-4 pt-5 text-white md:w-[250px] md:px-6 md:pb-6 md:pt-7">
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="plan-star absolute rounded-full bg-white"
              style={{ left: `${(i * 37 + 11) % 100}%`, top: `${(i * 53 + 7) % 92}%`, width: i % 3 ? 1.5 : 2.5, height: i % 3 ? 1.5 : 2.5, animationDelay: `${(i % 5) * 0.7}s` }}
            />
          ))}
          <motion.span
            aria-hidden
            className="plan-moon absolute right-5 top-5 size-10 rounded-full md:right-auto md:left-6 md:top-7 md:size-12"
            animate={{ scale: step === "done" ? 1.12 : 1, y: step === "done" ? -2 : 0 }}
            transition={{ duration: 0.9, ease: EASE }}
          />
          <div className="relative md:mt-20">
            <p className="text-[12px] font-semibold text-white/60">{mode === "tonight" ? "Tonight" : "Planning"}</p>
            <p className="mt-0.5 text-[18px] font-semibold tracking-tight">{(mode === "tonight" ? today : tomorrow).toFormat("cccc, LLL d")}</p>
          </div>
          {/* Tonight or tomorrow: one window, two plans. */}
          <div role="tablist" aria-label="What to plan" className="relative mt-4 grid grid-cols-2 rounded-full bg-white/10 p-1 text-[13px] font-semibold">
            {(["tonight", "tomorrow"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={cn("h-8 rounded-full transition-colors duration-200", mode === m ? "bg-white text-[#1e1b4b]" : "text-white/75 hover:text-white")}
              >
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
                  <div
                    className={cn(
                      "flex items-center gap-2.5 rounded-[12px] px-2 py-1.5 transition-colors duration-300 md:py-2",
                      state === "current" ? "bg-white/14" : "bg-transparent"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-[background-color,color] duration-300",
                        state === "done" ? "bg-white text-[#1e1b4b]" : state === "current" ? "bg-white/90 text-[#1e1b4b]" : "bg-white/12 text-white/70"
                      )}
                    >
                      {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={cn("truncate text-[13px] font-medium transition-colors", state === "next" ? "text-white/60" : "text-white")}>{s.label}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="relative mt-auto hidden text-[12px] leading-relaxed text-white/55 md:block">Takes about two minutes.</p>
        </aside>

        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <button
            onClick={() => handleOpenChange(false)}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
          >
            <X className="size-4" />
          </button>

          {mode === "tonight" ? (
            <TonightFlow onStep={setTonightStep} onClose={() => handleOpenChange(false)} />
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
              <motion.div
                key={step}
                custom={dir}
                initial={{ opacity: 0, x: 24 * dir }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 * dir }}
                transition={{ duration: MOTION.content / 1000, ease: EASE }}
              >
                {step === "wrap-up" &&
                  (todayLeftover.length === 0 ? (
                    <Empty icon={<Check className="size-5" />} text="You're all wrapped up for today." />
                  ) : (
                    <div className="flex flex-col gap-5">
                      <Progress done={wrapped} total={todayLeftover.length} />
                      {[
                        { label: "Due today", items: dueTodayLeft },
                        { label: "Overdue", items: lateLeft },
                      ]
                        .filter((g) => g.items.length > 0)
                        .map((g) => (
                          <div key={g.label}>
                            <GroupLabel label={g.label} count={g.items.length} />
                            <ul className="plan-list overflow-hidden rounded-[16px] border border-border">
                              {g.items.map((item) => {
                                const done = doneIds.has(`${item.kind}:${item.id}`);
                                return (
                                  <li key={`${item.kind}:${item.id}`} className={cn("flex items-center gap-3 border-b border-border px-3.5 py-2.5 transition-[opacity,background-color] duration-300 last:border-b-0", done && "bg-success-soft/40 opacity-60")}>
                                    <AnimatedCheckToggle done={done} onClick={() => !done && markDone(item)} />
                                    <ItemText item={item} done={done} />
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                    </div>
                  ))}

                {step === "preview" && (
                  <div className="flex flex-col gap-5">
                    {/* The week ahead at a glance: how heavy each day is. */}
                    <div className="rounded-[16px] border border-border px-4 pb-3 pt-3.5">
                      <div className="mb-2 flex items-baseline justify-between">
                        <p className="text-[12px] font-semibold text-foreground">The week ahead</p>
                        <p className="text-[12px] text-foreground-subtle">{load}</p>
                      </div>
                      <div className="flex h-24 items-end gap-2">
                        {weekDays.map((d, i) => (
                          <div key={d.date.toISODate()} className="flex flex-1 flex-col items-center gap-1">
                            <span className="text-[11px] font-semibold tabular-nums text-foreground-muted">{d.items.length || ""}</span>
                            <motion.span
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: MOTION.content / 1000, delay: 0.05 * i, ease: EASE }}
                              className="w-full origin-bottom rounded-[6px]"
                              style={{
                                height: `${Math.max(5, (d.items.length / busiest) * 56)}px`,
                                background: i === 0 ? "var(--accent)" : d.items.length ? "color-mix(in srgb, var(--accent) 35%, transparent)" : "var(--overlay-hover-strong)",
                              }}
                            />
                            <span className={cn("text-[11px] font-semibold", i === 0 ? "text-accent" : "text-foreground-subtle")}>{d.date.toFormat("ccc")}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    {tomorrowItems.length === 0 ? (
                      <Empty icon={<Moon className="size-5" />} text="Nothing due tomorrow yet." />
                    ) : (
                      <div>
                        <GroupLabel label={`Due ${tomorrow.toFormat("cccc")}`} count={tomorrowItems.length} />
                        <ul className="plan-list overflow-hidden rounded-[16px] border border-border">
                          {tomorrowItems.map((item) => (
                            <li key={`${item.kind}:${item.id}`} className="flex items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0">
                              <span className="w-14 shrink-0 text-[12px] font-medium tabular-nums text-foreground-muted">{item.time ?? "Anytime"}</span>
                              <span className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: item.color }} />
                              <ItemText item={item} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {step === "focus" && (
                  <div className="flex flex-col gap-4">
                    {/* Three slots fill up as you choose. */}
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map((i) => {
                        const item = focusItems[i];
                        return (
                          <div
                            key={i}
                            className={cn(
                              "flex h-[68px] flex-col justify-between rounded-[14px] px-3 py-2.5 transition-[background-color,box-shadow,border-color] duration-300",
                              item ? "border border-transparent bg-accent text-accent-foreground" : "border border-dashed border-border-strong text-foreground-subtle"
                            )}
                          >
                            <span className="text-[11px] font-semibold opacity-80">{i + 1}</span>
                            <span className="line-clamp-1 text-[13px] font-semibold">{item ? item.title : "Open slot"}</span>
                          </div>
                        );
                      })}
                    </div>
                    {candidates.length === 0 ? (
                      <Empty icon={<Sparkles className="size-5" />} text="Nothing to prioritize." />
                    ) : (
                      <ul className="plan-list overflow-hidden rounded-[16px] border border-border">
                        {candidates.map((item) => {
                          const key = `${item.kind}:${item.id}`;
                          const n = focusIds.indexOf(key);
                          const picked = n !== -1;
                          return (
                            <li key={key} className="border-b border-border last:border-b-0">
                              <button
                                onClick={() => toggleFocus(key)}
                                disabled={!picked && focusIds.length >= 3}
                                className={cn(
                                  "flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-[background-color,opacity] duration-200 disabled:opacity-40",
                                  picked ? "bg-accent-soft" : "hover:bg-overlay-hover"
                                )}
                              >
                                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors duration-200", picked ? "bg-accent text-accent-foreground" : "border border-border-strong text-foreground-subtle")}>
                                  {picked ? n + 1 : <Star className="size-3" />}
                                </span>
                                <ItemText item={item} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {step === "done" && (
                  <div className="flex flex-col gap-4 pt-1">
                    {focusItems.length > 0 ? (
                      <ol className="overflow-hidden rounded-[16px] border border-border">
                        {focusItems.map((item, i) => (
                          <motion.li
                            key={`${item.kind}:${item.id}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: MOTION.content / 1000, delay: 0.08 * i, ease: EASE }}
                            className="flex items-center gap-3 border-b border-border px-3.5 py-3 last:border-b-0"
                          >
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-warning text-[12px] font-semibold text-white">{i + 1}</span>
                            <ItemText item={item} />
                            <Star className="size-4 shrink-0 fill-warning text-warning" />
                          </motion.li>
                        ))}
                      </ol>
                    ) : (
                      <Empty icon={<Moon className="size-5" />} text="No focus picked for tomorrow." />
                    )}
                    <p className="text-[13px] text-foreground-subtle">
                      {wrapped > 0 ? `You wrapped up ${wrapped} ${wrapped === 1 ? "thing" : "things"} tonight. ` : ""}
                      Tomorrow, they&apos;re your plan on Today.
                    </p>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <footer className="flex shrink-0 items-center gap-2 border-t border-border px-6 py-3.5 sm:px-7">
            {step !== "wrap-up" && step !== "done" && (
              <button
                onClick={() => go(step === "focus" ? "preview" : "wrap-up")}
                className="flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
              >
                <ArrowLeft className="size-4" /> Back
              </button>
            )}
            <span className="flex-1" />
            <button
              onClick={() => (step === "wrap-up" ? go("preview") : step === "preview" ? go("focus") : step === "focus" ? finish() : handleOpenChange(false))}
              disabled={saving}
              className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
            >
              {step === "focus" ? (focusIds.length ? "Set my focus" : "Skip") : step === "done" ? "Good night" : "Next"}
              {step === "done" ? <Moon className="size-4" /> : step === "focus" ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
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
