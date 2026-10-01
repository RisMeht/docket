"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, ArrowRight, ArrowLeft, Star, Check, Sparkles, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AnimatedCheckToggle } from "@/components/motion/animated-icons";
import { useAssignmentActions, useTasks } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Item = { kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string };

const STEPS = [
  { key: "wrap-up", label: "Wrap up" },
  { key: "preview", label: "Tomorrow" },
  { key: "focus", label: "Focus" },
] as const;
type Step = (typeof STEPS)[number]["key"] | "done";
const EASE = [0.32, 0.72, 0, 1] as const;

export function PlanTomorrowTrigger() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="glass-control flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground"
      >
        <Moon className="size-3.5" /> Plan tomorrow
      </button>
      <PlanTomorrowDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/** A small night sky: the evening ritual gets its own mood. */
function NightSky({ step }: { step: Step }) {
  return (
    <div className="plan-sky relative h-32 shrink-0 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className="plan-star absolute rounded-full bg-white"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 85}%`, width: i % 3 ? 2 : 3, height: i % 3 ? 2 : 3, animationDelay: `${(i % 5) * 0.6}s` }}
        />
      ))}
      <motion.span
        aria-hidden
        className="absolute right-16 top-4 flex size-12 items-center justify-center rounded-full"
        animate={{ y: step === "done" ? -4 : 0, scale: step === "done" ? 1.08 : 1 }}
        transition={{ duration: 0.8, ease: EASE }}
        style={{ background: "radial-gradient(circle at 35% 30%, #fffbe6, #fde68a 55%, #f5c451)", boxShadow: "0 0 40px 8px rgba(253,230,138,0.35)" }}
      />
    </div>
  );
}

function PlanTomorrowDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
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

  const asItem = (kind: Item["kind"], id: string, title: string, course: string | null, color: string): Item => ({ kind, id, title, course, color });

  const loaded = assignments.length > 0;
  // Frozen when the sheet opens, so ticking things off doesn't make rows jump away.
  const todayLeftover: Item[] = useMemo(() => {
    const a = assignments
      .filter((x) => x.status === "due_today" || x.status === "overdue" || x.status === "missing")
      .map((x) => asItem("assignment", x.id, x.name, x.course.courseCode ?? x.course.name, x.course.color));
    const t = tasks
      .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz) <= today.endOf("day"))
      .map((x) => asItem("task", x.id, x.title, null, "var(--accent)"));
    return [...a, ...t];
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
        .map((x) => asItem("assignment", x.id, x.name, x.course.courseCode ?? x.course.name, x.course.color));
      const t = tasks
        .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz).hasSame(date, "day"))
        .map((x) => asItem("task", x.id, x.title, null, "var(--accent)"));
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
    onOpenChange(v);
    if (!v)
      setTimeout(() => {
        setStep("wrap-up");
        setFocusIds([]);
        setDoneIds(new Set());
      }, 300);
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
  const heading =
    step === "wrap-up"
      ? { title: "Wrap up today", sub: todayLeftover.length ? `${todayLeftover.length - doneIds.size} still open — tick off anything you finished.` : "Nothing left hanging. Clean slate." }
      : step === "preview"
        ? { title: tomorrow.toFormat("cccc, LLLL d"), sub: tomorrowItems.length ? `${tomorrowItems.length} due tomorrow` : "Nothing due tomorrow — a lighter day." }
        : step === "focus"
          ? { title: "Pick your top 3", sub: "They'll be starred, so they lead your Today page." }
          : { title: "Tomorrow's set", sub: "Rest up — it'll all be waiting, in order." };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showClose={false} className="flex h-[min(680px,calc(100dvh-2rem))] max-w-xl flex-col gap-0 overflow-hidden p-0">
        <NightSky step={step} />
        <button
          onClick={() => handleOpenChange(false)}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
        >
          <X className="size-4" />
        </button>

        {/* Title card floats up out of the sky. */}
        <div className="relative -mt-12 px-5">
          <div className="glass rounded-[var(--radius-xl)] px-5 py-4">
            {step !== "done" && (
              <div className="mb-3 flex items-center gap-2">
                {STEPS.map((s, i) => (
                  <div key={s.key} className="flex flex-1 flex-col gap-1.5">
                    <span className="h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                      <span className="block h-full rounded-full bg-accent transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ transform: `scaleX(${stepIndex >= i ? 1 : 0})`, transformOrigin: "left" }} />
                    </span>
                    <span className={cn("text-[10.5px] font-semibold uppercase tracking-wide transition-colors", stepIndex >= i ? "text-accent" : "text-foreground-subtle")}>{s.label}</span>
                  </div>
                ))}
              </div>
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2, ease: EASE }}>
                <DialogTitle className="text-[20px] font-semibold tracking-tight">{heading.title}</DialogTitle>
                <p className="mt-0.5 text-[13px] text-foreground-muted">{heading.sub}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-2 pt-4">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: 28 * dir }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 * dir }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              {step === "wrap-up" &&
                (todayLeftover.length === 0 ? (
                  <Empty icon={<Check className="size-5" />} text="You're all wrapped up for today." />
                ) : (
                  <div className="plan-list flex flex-col gap-1.5">
                    {todayLeftover.map((item) => {
                      const done = doneIds.has(`${item.kind}:${item.id}`);
                      return (
                        <div key={`${item.kind}:${item.id}`} className={cn("glass-control flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-opacity duration-300", done && "opacity-55")}>
                          <AnimatedCheckToggle done={done} onClick={() => !done && markDone(item)} />
                          <ItemText item={item} done={done} />
                        </div>
                      );
                    })}
                  </div>
                ))}

              {step === "preview" && (
                <div className="flex flex-col gap-4">
                  {/* The week ahead at a glance: how heavy each day is. */}
                  <div className="glass-control rounded-[18px] px-4 pb-3 pt-3.5">
                    <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">The week ahead</p>
                    <div className="flex h-24 items-end gap-2">
                      {weekDays.map((d, i) => (
                        <div key={d.date.toISODate()} className="flex flex-1 flex-col items-center gap-1">
                          <span className="text-[10.5px] font-semibold tabular-nums text-foreground-muted">{d.items.length || ""}</span>
                          <motion.span
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{ duration: 0.5, delay: 0.05 * i, ease: EASE }}
                            className="w-full origin-bottom rounded-[6px]"
                            style={{
                              height: `${Math.max(6, (d.items.length / busiest) * 56)}px`,
                              background: i === 0 ? "var(--accent)" : d.items.length ? "color-mix(in srgb, var(--accent) 40%, transparent)" : "var(--overlay-hover-strong)",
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
                    <div className="plan-list flex flex-col gap-1.5">
                      {tomorrowItems.map((item) => (
                        <div key={`${item.kind}:${item.id}`} className="glass-control flex items-center gap-3 rounded-[16px] px-3 py-2.5">
                          <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: item.color }} />
                          <ItemText item={item} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === "focus" && (
                <div className="flex flex-col gap-3">
                  {/* Three slots fill up as you choose. */}
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((i) => {
                      const item = focusItems[i];
                      return (
                        <div
                          key={i}
                          className={cn(
                            "flex h-16 flex-col items-start justify-between rounded-[14px] px-2.5 py-2 transition-[background-color,box-shadow] duration-300",
                            item ? "glass-tint text-accent-foreground" : "border border-dashed border-border-strong text-foreground-subtle"
                          )}
                        >
                          <span className="text-[11px] font-bold">{i + 1}</span>
                          <span className="line-clamp-1 w-full text-[11.5px] font-semibold">{item ? item.title : "Empty"}</span>
                        </div>
                      );
                    })}
                  </div>
                  {candidates.length === 0 ? (
                    <Empty icon={<Sparkles className="size-5" />} text="Nothing to prioritize — you're clear." />
                  ) : (
                    <div className="plan-list flex flex-col gap-1.5">
                      {candidates.map((item) => {
                        const key = `${item.kind}:${item.id}`;
                        const n = focusIds.indexOf(key);
                        const picked = n !== -1;
                        return (
                          <button
                            key={key}
                            onClick={() => toggleFocus(key)}
                            disabled={!picked && focusIds.length >= 3}
                            className={cn(
                              "flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[background-color,box-shadow,opacity,transform] duration-200 active:scale-[0.985] disabled:opacity-40",
                              picked ? "bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--accent)]" : "glass-control hover:brightness-[1.03]"
                            )}
                          >
                            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold transition-colors", picked ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-subtle")}>
                              {picked ? n + 1 : <Star className="size-3.5" />}
                            </span>
                            <ItemText item={item} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {step === "done" && (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  {focusItems.length > 0 ? (
                    <div className="flex w-full flex-col gap-1.5">
                      {focusItems.map((item, i) => (
                        <motion.div
                          key={`${item.kind}:${item.id}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.4, delay: 0.08 * i, ease: EASE }}
                          className="glass-control flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-warning text-[12px] font-bold text-white">{i + 1}</span>
                          <ItemText item={item} />
                          <Star className="size-4 shrink-0 fill-warning text-warning" />
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-6 text-[13.5px] text-foreground-muted">No focus picked — go in open tomorrow.</p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="flex shrink-0 items-center gap-2 border-t border-border px-5 py-3.5">
          {step !== "wrap-up" && step !== "done" && (
            <button
              onClick={() => go(step === "focus" ? "preview" : "wrap-up")}
              className="flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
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
      </DialogContent>
    </Dialog>
  );
}

function ItemText({ item, done }: { item: Item; done?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className={cn("block truncate text-[13.5px] font-medium text-foreground", done && "text-foreground-subtle line-through")}>{item.title}</span>
      <span className="flex items-center gap-1.5 text-[11.5px] text-foreground-subtle">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
        <span className="truncate">{item.course ?? "Task"}</span>
      </span>
    </span>
  );
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <p className="text-[13.5px] text-foreground-muted">{text}</p>
    </div>
  );
}
