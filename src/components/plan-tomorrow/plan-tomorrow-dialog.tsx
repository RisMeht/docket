"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Moon, ArrowRight, ArrowLeft, Star, PartyPopper, Check } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AnimatedCheckToggle } from "@/components/motion/animated-icons";
import { useAssignmentActions, useTasks } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Item =
  | { kind: "assignment"; id: string; title: string; course: string | null; done: boolean; starred: boolean }
  | { kind: "task"; id: string; title: string; course: null; done: boolean; starred: boolean };

const STEPS = ["wrap-up", "preview", "focus", "done"] as const;
type Step = (typeof STEPS)[number];

export function PlanTomorrowTrigger() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 self-start rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-foreground-muted transition-colors hover:border-border-strong hover:text-foreground"
      >
        <Moon className="size-3.5" /> Plan tomorrow
      </button>
      <PlanTomorrowDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function PlanTomorrowDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { assignments, timezone, toggleComplete, toggleStar } = useAssignmentActions();
  const { tasks, mutate: mutateTasks } = useTasks();
  const [step, setStep] = useState<Step>("wrap-up");
  const [focusIds, setFocusIds] = useState<Set<string>>(new Set());

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const tomorrow = now.plus({ days: 1 });

  const todayLeftover: Item[] = useMemo(() => {
    const a: Item[] = assignments
      .filter((x) => x.status === "due_today" || x.status === "overdue" || x.status === "missing")
      .map((x) => ({ kind: "assignment", id: x.id, title: x.name, course: x.course.courseCode ?? x.course.name, done: false, starred: x.starred }));
    const t: Item[] = tasks
      .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz) <= now.endOf("day"))
      .map((x) => ({ kind: "task", id: x.id, title: x.title, course: null, done: false, starred: x.starred }));
    return [...a, ...t];
  }, [assignments, tasks, tz, now]);

  // The next 7 days (tomorrow through day+7), each bucketed separately so
  // the preview can show a real week-ahead view instead of just tomorrow.
  const weekDays = useMemo(() => {
    const days: { date: DateTime; items: Item[] }[] = [];
    for (let offset = 1; offset <= 7; offset++) {
      const date = now.plus({ days: offset });
      const a: Item[] = assignments
        .filter((x) => x.status !== "completed" && x.dueAt && DateTime.fromISO(x.dueAt, { zone: "utc" }).setZone(tz).hasSame(date, "day"))
        .map((x) => ({ kind: "assignment", id: x.id, title: x.name, course: x.course.courseCode ?? x.course.name, done: false, starred: x.starred }));
      const t: Item[] = tasks
        .filter((x) => !x.completed && x.dueAt && DateTime.fromISO(x.dueAt).setZone(tz).hasSame(date, "day"))
        .map((x) => ({ kind: "task", id: x.id, title: x.title, course: null, done: false, starred: x.starred }));
      days.push({ date, items: [...a, ...t] });
    }
    return days;
  }, [assignments, tasks, tz, now]);

  const tomorrowItems = weekDays[0]?.items ?? [];
  const weekItems = useMemo(() => weekDays.flatMap((d) => d.items), [weekDays]);

  const focusCandidates = useMemo(() => {
    const seen = new Set<string>();
    const combined = [...todayLeftover, ...weekItems];
    return combined.filter((i) => {
      const key = `${i.kind}:${i.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [todayLeftover, weekItems]);

  function reset() {
    setStep("wrap-up");
    setFocusIds(new Set());
  }

  function handleOpenChange(v: boolean) {
    onOpenChange(v);
    if (!v) setTimeout(reset, 250);
  }

  async function markTaskDone(id: string) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true }),
    });
    mutateTasks();
  }

  function toggleFocus(key: string) {
    setFocusIds((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else if (next.size < 3) next.add(key);
      return next;
    });
  }

  async function finish() {
    for (const key of focusIds) {
      const [kind, id] = key.split(":");
      if (kind === "assignment") await toggleStar(id, true);
      else {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ starred: true }),
        });
      }
    }
    mutateTasks();
    setStep("done");
  }

  const focusItems = focusCandidates.filter((i) => focusIds.has(`${i.kind}:${i.id}`));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <div className="mb-5 flex items-center gap-2 pr-8">
          {STEPS.slice(0, 3).map((s, i) => (
            <div
              key={s}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                STEPS.indexOf(step) >= i ? "bg-accent" : "bg-overlay-hover-strong"
              )}
            />
          ))}
        </div>

        {step === "wrap-up" && (
          <motion.div key="wrap-up" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            <h2 className="text-[18px] font-semibold tracking-tight">Wrap up today</h2>
            <p className="mt-1 text-[13px] text-foreground-muted">
              {todayLeftover.length === 0
                ? "Nothing left hanging from today — clean slate."
                : `${todayLeftover.length} item${todayLeftover.length === 1 ? "" : "s"} still open from today.`}
            </p>
            <div className="mt-4 flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {todayLeftover.map((item) => (
                <div key={`${item.kind}:${item.id}`} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 hover:bg-overlay-hover">
                  <AnimatedCheckToggle
                    done={item.done}
                    onClick={() => (item.kind === "assignment" ? toggleComplete(item.id, true) : markTaskDone(item.id))}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-foreground">{item.title}</p>
                    {item.course && <p className="truncate text-[11px] text-foreground-subtle">{item.course}</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <Button onClick={() => setStep("preview")}>
                Next <ArrowRight />
              </Button>
            </div>
          </motion.div>
        )}

        {step === "preview" && (
          <motion.div key="preview" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            <h2 className="text-[18px] font-semibold tracking-tight">{tomorrow.toFormat("EEEE, MMMM d")}</h2>
            <p className="mt-1 text-[13px] text-foreground-muted">
              {tomorrowItems.length === 0
                ? "Nothing due tomorrow yet — a light day."
                : `${tomorrowItems.length} item${tomorrowItems.length === 1 ? "" : "s"} due tomorrow.`}
            </p>
            <div className="mt-4 flex max-h-44 flex-col gap-0.5 overflow-y-auto">
              {tomorrowItems.map((item) => (
                <div key={`${item.kind}:${item.id}`} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2">
                  <div className="size-1.5 shrink-0 rounded-full bg-foreground-subtle" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-foreground">{item.title}</p>
                    {item.course && <p className="truncate text-[11px] text-foreground-subtle">{item.course}</p>}
                  </div>
                </div>
              ))}
            </div>

            {weekDays.slice(1).some((d) => d.items.length > 0) && (
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
                  Rest of the week
                </p>
                <div className="mt-2 flex max-h-52 flex-col gap-2 overflow-y-auto">
                  {weekDays.slice(1).map(
                    (day) =>
                      day.items.length > 0 && (
                        <div key={day.date.toISODate()}>
                          <p className="px-2 text-[11px] font-medium text-foreground-subtle">{day.date.toFormat("EEEE, MMM d")}</p>
                          {day.items.map((item) => (
                            <div key={`${item.kind}:${item.id}`} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-1.5">
                              <div className="size-1.5 shrink-0 rounded-full bg-foreground-subtle/60" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[12.5px] text-foreground-muted">{item.title}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                  )}
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-between">
              <Button variant="ghost" onClick={() => setStep("wrap-up")}>
                <ArrowLeft /> Back
              </Button>
              <Button onClick={() => setStep("focus")}>
                Next <ArrowRight />
              </Button>
            </div>
          </motion.div>
        )}

        {step === "focus" && (
          <motion.div key="focus" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            <h2 className="text-[18px] font-semibold tracking-tight">Pick up to 3 to focus on</h2>
            <p className="mt-1 text-[13px] text-foreground-muted">
              Starred so they stand out — pulled from what&apos;s left today and everything due this week.
            </p>
            <div className="mt-4 flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {focusCandidates.length === 0 && (
                <p className="px-2 py-6 text-center text-[13px] text-foreground-subtle">Nothing to prioritize — you&apos;re clear.</p>
              )}
              {focusCandidates.map((item) => {
                const key = `${item.kind}:${item.id}`;
                const selected = focusIds.has(key);
                return (
                  <button
                    key={key}
                    onClick={() => toggleFocus(key)}
                    disabled={!selected && focusIds.size >= 3}
                    className={cn(
                      "flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left transition-colors disabled:opacity-40",
                      selected ? "bg-accent-soft" : "hover:bg-overlay-hover"
                    )}
                  >
                    <Star className={cn("size-4 shrink-0", selected ? "fill-warning text-warning" : "text-foreground-subtle")} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-foreground">{item.title}</p>
                      {item.course && <p className="truncate text-[11px] text-foreground-subtle">{item.course}</p>}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex justify-between">
              <Button variant="ghost" onClick={() => setStep("preview")}>
                <ArrowLeft /> Back
              </Button>
              <Button onClick={finish}>
                {focusIds.size === 0 ? "Skip" : "Set my focus"} <Check />
              </Button>
            </div>
          </motion.div>
        )}

        {step === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center py-4 text-center"
          >
            <div className="flex size-12 items-center justify-center rounded-full bg-success-soft">
              <PartyPopper className="size-6 text-success" />
            </div>
            <h2 className="mt-3 text-[18px] font-semibold tracking-tight">Tomorrow&apos;s set.</h2>
            {focusItems.length > 0 ? (
              <div className="mt-3 flex w-full flex-col gap-1.5">
                {focusItems.map((item) => (
                  <div key={`${item.kind}:${item.id}`} className="flex items-center gap-2 rounded-[var(--radius-md)] bg-surface-2 px-3 py-2 text-left">
                    <Star className="size-3.5 shrink-0 fill-warning text-warning" />
                    <p className="truncate text-[13px] text-foreground">{item.title}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-foreground-muted">No pressure — go in open tomorrow.</p>
            )}
            <Button className="mt-5" onClick={() => handleOpenChange(false)}>
              Done
            </Button>
          </motion.div>
        )}
      </DialogContent>
    </Dialog>
  );
}
