"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { mutate as globalMutate } from "swr";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, Clock, Sparkles, Sun } from "@/components/icons";
import { DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAssignmentActions, useTaskActions, useTasks } from "@/lib/hooks";
import { ESTIMATES, formatMinutes, saveDayPlan, usePlan } from "@/lib/plan";
import { pickForTonight } from "@/lib/plan-night";
import { cn } from "@/lib/utils";

const EASE = CALM_EASE;
export const TONIGHT_STEPS = [
  { key: "pick", label: "Pick" },
  { key: "time", label: "Timeline" },
] as const;
type Step = "pick" | "time" | "done";

type Item = { key: string; kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string; due: DateTime | null; estimate: number | null; late: boolean };

const BREAK = 5;
const END_OPTIONS = [21, 22, 23, 24];

/**
 * Plan tonight: choose what you'll actually do before bed, say roughly how
 * long each takes, and see when you'll be done. Saved as today's plan,
 * which Today shows in order.
 */
export function TonightFlow({ onStep, onClose }: { onStep: (i: number) => void; onClose: () => void }) {
  const { assignments, timezone, update } = useAssignmentActions({ excludeHidden: true });
  const { tasks } = useTasks();
  const taskActions = useTaskActions();
  const { items: planned } = usePlan();
  const tz = timezone ?? "America/New_York";
  const [now] = useState(() => DateTime.now().setZone(tz));
  const todayIso = now.toISODate()!;

  const all: Item[] = useMemo(() => {
    const horizon = now.plus({ days: 7 }).endOf("day");
    const a = assignments
      .filter((x) => x.status !== "completed" && x.status !== "excused" && x.dueAt)
      .map((x) => {
        const due = DateTime.fromISO(x.dueAt!, { zone: "utc" }).setZone(tz);
        return { key: `assignment:${x.id}`, kind: "assignment" as const, id: x.id, title: x.name, course: x.course.courseCode ?? x.course.name, color: x.course.color, due, estimate: x.estimateMinutes ?? null, late: x.status === "missing" || x.status === "overdue" };
      })
      .filter((x) => x.late || x.due <= horizon);
    const t = tasks
      .filter((x) => !x.completed && (!x.dueAt || DateTime.fromISO(x.dueAt).setZone(tz) <= horizon))
      .map((x) => {
        const due = x.dueAt ? DateTime.fromISO(x.dueAt).setZone(tz) : null;
        return { key: `task:${x.id}`, kind: "task" as const, id: x.id, title: x.title, course: null, color: "var(--accent)", due, estimate: x.estimateMinutes ?? null, late: !!due && due < now.startOf("day") };
      });
    // Late first, then by due date, undated tasks last.
    return [...a, ...t].sort((x, y) => Number(y.late) - Number(x.late) || (x.due?.toMillis() ?? Infinity) - (y.due?.toMillis() ?? Infinity));
  }, [assignments, tasks, tz, now]);

  const byKey = useMemo(() => new Map(all.map((i) => [i.key, i])), [all]);
  const alreadyTonight = planned.filter((p) => p.plannedFor === todayIso).sort((a, b) => a.position - b.position).map((p) => `${p.kind}:${p.id}`);
  const [picked, setPicked] = useState<string[] | null>(null);
  const order = (picked ?? alreadyTonight).filter((k) => byKey.has(k));
  const [step, setStepRaw] = useState<Step>("pick");
  const [dir, setDir] = useState(1);
  const [endHour, setEndHour] = useState(() => Math.min(24, Math.max(22, now.hour + 2)));
  const [breaks, setBreaks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [moved, setMoved] = useState<string[]>([]);

  const setStep = (s: Step) => {
    const ord: Step[] = ["pick", "time", "done"];
    setDir(ord.indexOf(s) >= ord.indexOf(step) ? 1 : -1);
    setStepRaw(s);
    onStep(ord.indexOf(s));
  };

  const toggle = (k: string) => setPicked((cur) => {
    const base = cur ?? order;
    return base.includes(k) ? base.filter((x) => x !== k) : base.length < 8 ? [...base, k] : base;
  });
  const move = (k: string, by: number) => setPicked(() => {
    const base = [...order];
    const i = base.indexOf(k);
    const j = i + by;
    if (i < 0 || j < 0 || j >= base.length) return base;
    [base[i], base[j]] = [base[j], base[i]];
    return base;
  });

  async function setEstimate(item: Item, minutes: number) {
    if (item.kind === "assignment") await update(item.id, { estimateMinutes: minutes });
    else await taskActions.update(item.id, { estimateMinutes: minutes });
  }

  // The timeline: from now (rounded up to 5 minutes), one after another.
  const start = now.plus({ minutes: 5 - (now.minute % 5) }).startOf("minute");
  const end = now.startOf("day").plus({ hours: endHour });
  const items = order.map((k) => byKey.get(k)!);
  const slots = items.reduce<{ it: Item; s: DateTime; e: DateTime; guessed: boolean }[]>((acc, it) => {
    const prev = acc.at(-1);
    const s = prev ? prev.e.plus({ minutes: breaks ? BREAK : 0 }) : start;
    return [...acc, { it, s, e: s.plus({ minutes: it.estimate ?? 30 }), guessed: it.estimate == null }];
  }, []);
  const finish = slots.length ? slots[slots.length - 1].e : start;
  const work = items.reduce((n, it) => n + (it.estimate ?? 30), 0);
  const over = Math.round(finish.diff(end, "minutes").minutes);

  // "Plan my night": the most pressing work that fits before the finish
  // time, breaks included, then straight to the timeline.
  const planForMe = () => {
    const minutes = Math.max(0, Math.round(end.diff(start, "minutes").minutes));
    setPicked(pickForTonight(all.map((it) => ({ key: it.key, estimate: it.estimate })), minutes, breaks ? BREAK : 0));
    setStep("time");
  };

  async function save() {
    setSaving(true);
    try {
      await saveDayPlan(todayIso, items.map((i) => ({ kind: i.kind, id: i.id })));
      const tomorrow = now.plus({ days: 1 }).toISODate()!;
      for (const k of moved) {
        const [kind, id] = k.split(":");
        await fetch("/api/plan", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, plannedFor: tomorrow }) });
      }
      await Promise.all([globalMutate("/api/plan"), globalMutate("/api/assignments")]);
      setStep("done");
    } catch {
      toast.error("Couldn't save your plan. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const heading =
    step === "pick"
      ? { eyebrow: "Step 1 of 2", title: "What's happening tonight?", sub: order.length ? `${order.length} picked · about ${formatMinutes(work)} of work` : "Pick the things you'll actually do. Late work is at the top." }
      : step === "time"
        ? { eyebrow: "Step 2 of 2", title: `Done by ${finish.toFormat("h:mm a")}`, sub: over > 0 ? `That's ${formatMinutes(over)} past ${end.toFormat("h a")}. Move something to tomorrow, or trim the times.` : `${formatMinutes(work)} of work, finished with ${formatMinutes(-over)} to spare.` }
        : { eyebrow: "All set", title: "Tonight's plan is on Today", sub: items.length ? `Start with ${items[0].title}.` : "Nothing planned. Enjoy the night off." };

  return (
    <>
      <div className="shrink-0 px-6 pb-3 pt-6 sm:px-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
            <p className="text-[12px] font-semibold text-accent">{heading.eyebrow}</p>
            <DialogTitle className="mt-1 pr-10 text-[24px] font-semibold tracking-[-0.015em]">{heading.title}</DialogTitle>
            <p className={cn("mt-1 text-[14px]", step === "time" && over > 0 ? "text-warning" : "text-foreground-muted")}>{heading.sub}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pb-4 pt-2 sm:px-7">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
            {step === "pick" &&
              (all.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-foreground-muted">Nothing due this week. Take the night off.</p>
              ) : (
                <>
                <button
                  type="button"
                  onClick={planForMe}
                  className="mb-3 flex w-full items-center gap-3 rounded-[16px] bg-accent-soft px-3.5 py-3 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--accent)_18%,transparent)]"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Sparkles className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-foreground">Plan my night</span>
                    <span className="block text-[12px] text-foreground-muted">Picks what&apos;s most pressing and fits before {end.toFormat("h a")}, with breaks.</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-accent" />
                </button>
                <ul className="plan-list overflow-hidden rounded-[16px] border border-border">
                  {all.map((it) => {
                    const n = order.indexOf(it.key);
                    const on = n !== -1;
                    return (
                      <li key={it.key} className={cn("flex items-center gap-3 border-b border-border px-3.5 py-2.5 transition-colors last:border-b-0", on && "bg-accent-soft")}>
                        <button
                          type="button"
                          onClick={() => toggle(it.key)}
                          aria-pressed={on}
                          aria-label={on ? `Remove ${it.title} from tonight` : `Add ${it.title} to tonight`}
                          className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors", on ? "bg-accent text-accent-foreground" : "border border-border-strong text-foreground-subtle hover:border-accent")}
                        >
                          {on ? n + 1 : null}
                        </button>
                        <button type="button" onClick={() => toggle(it.key)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-[14px] font-medium text-foreground">{it.title}</span>
                          <span className="flex items-center gap-1.5 text-[12px] text-foreground-subtle">
                            <span className="size-1.5 shrink-0 rounded-full" style={{ background: it.color }} />
                            <span className="truncate">{it.course ?? "Task"}</span>
                            <span aria-hidden>·</span>
                            <span className={cn("shrink-0", it.late && "font-semibold text-danger")}>{dueLabel(it, now)}</span>
                          </span>
                        </button>
                        <EstimatePicker value={it.estimate} onPick={(m) => void setEstimate(it, m)} />
                      </li>
                    );
                  })}
                </ul>
                </>
              ))}

            {step === "time" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="text-foreground-muted">Finish by</span>
                  {END_OPTIONS.map((h) => (
                    <button key={h} type="button" onClick={() => setEndHour(h)} className={cn("h-8 rounded-full px-3 font-semibold transition-colors", endHour === h ? "bg-foreground text-background" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}>
                      {h === 24 ? "Midnight" : DateTime.fromObject({ hour: h }).toFormat("h a")}
                    </button>
                  ))}
                  <button type="button" onClick={() => setBreaks((b) => !b)} className={cn("ml-auto h-8 rounded-full px-3 font-semibold transition-colors", breaks ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-muted")}>
                    {breaks ? "5 min breaks: on" : "5 min breaks: off"}
                  </button>
                </div>
                {slots.length === 0 ? (
                  <p className="py-10 text-center text-[14px] text-foreground-muted">You didn&apos;t pick anything. Go back, or save an empty night.</p>
                ) : (
                  <ol className="relative flex flex-col gap-2">
                    {slots.map(({ it, s, e, guessed }, i) => {
                      const late = e > end;
                      return (
                        <li key={it.key} className={cn("flex items-center gap-3 rounded-[16px] border px-3.5 py-3", late ? "border-warning/40 bg-warning-soft/50" : "border-border")}>
                          <span className="w-[74px] shrink-0 text-[13px] font-semibold tabular-nums text-foreground">
                            {s.toFormat("h:mm")}
                            <span className="block text-[12px] font-medium text-foreground-subtle">to {e.toFormat("h:mm a")}</span>
                          </span>
                          <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: it.color }} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium text-foreground">{it.title}</span>
                            <span className="text-[12px] text-foreground-subtle">
                              {it.course ?? "Task"} · {guessed ? "about 30m (a guess)" : formatMinutes(it.estimate!)}
                            </span>
                          </span>
                          {late && !moved.includes(it.key) && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoved((m) => [...m, it.key]);
                                setPicked(order.filter((k) => k !== it.key));
                              }}
                              className="h-8 shrink-0 rounded-full bg-overlay-hover px-3 text-[12px] font-semibold text-foreground hover:bg-overlay-hover-strong"
                            >
                              Tomorrow
                            </button>
                          )}
                          <span className="flex shrink-0 flex-col">
                            <button type="button" aria-label="Earlier" disabled={i === 0} onClick={() => move(it.key, -1)} className="flex size-6 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground disabled:opacity-30">
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button type="button" aria-label="Later" disabled={i === slots.length - 1} onClick={() => move(it.key, 1)} className="flex size-6 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground disabled:opacity-30">
                              <ArrowDown className="size-3.5" />
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {moved.length > 0 && <p className="text-[13px] text-foreground-muted">{moved.length} moved to tomorrow&apos;s plan.</p>}
              </div>
            )}

            {step === "done" && (
              <ol className="flex flex-col gap-2 pt-1">
                {slots.map(({ it, s }, i) => (
                  <motion.li key={it.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: MOTION.content / 1000, delay: 0.06 * i, ease: EASE }} className="flex items-center gap-3 rounded-[16px] border border-border px-3.5 py-3">
                    <span className="w-14 shrink-0 text-[13px] font-semibold tabular-nums text-foreground">{s.toFormat("h:mm")}</span>
                    <span className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: it.color }} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{it.title}</span>
                  </motion.li>
                ))}
              </ol>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-border px-6 py-3.5 sm:px-7">
        {step === "time" && (
          <button onClick={() => setStep("pick")} className="flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
            <ArrowLeft className="size-4" /> Back
          </button>
        )}
        {step === "pick" && <span className="text-[13px] text-foreground-subtle">Tap the time to change an estimate.</span>}
        <span className="flex-1" />
        <button
          onClick={() => (step === "pick" ? setStep("time") : step === "time" ? void save() : onClose())}
          disabled={saving}
          className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.97]"
        >
          {step === "pick" ? "See my night" : step === "time" ? (saving ? "Saving…" : "Save tonight's plan") : "Let's go"}
          {step === "done" ? <Sun className="size-4" /> : step === "time" ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
        </button>
      </footer>
    </>
  );
}

function dueLabel(it: Item, now: DateTime) {
  if (!it.due) return "No due date";
  if (it.late) return `Was due ${it.due.toFormat("ccc")}`;
  if (it.due.hasSame(now, "day")) return `Due tonight ${it.due.toFormat("h:mm a")}`;
  if (it.due.hasSame(now.plus({ days: 1 }), "day")) return `Due tomorrow ${it.due.toFormat("h:mm a")}`;
  return `Due ${it.due.toFormat("ccc")}`;
}

function EstimatePicker({ value, onPick }: { value: number | null; onPick: (m: number) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn("flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold transition-colors", value ? "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong" : "border border-dashed border-border-strong text-foreground-muted hover:text-foreground")}>
          <Clock className="size-3.5" />
          {value ? formatMinutes(value) : "How long?"}
          <ChevronDown className="size-3 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[300px] overflow-y-auto">
        {ESTIMATES.map((m) => (
          <DropdownMenuItem key={m} onSelect={() => onPick(m)}>
            {formatMinutes(m)}
            {m === value && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

