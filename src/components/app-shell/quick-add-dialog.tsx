"use client";
import { afterDialogExitMs, CALM_EASE, MOTION } from "@/lib/motion";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { signal } from "@/lib/ui-bus";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { CalendarClock, Flag, X, Loader2, AlignLeft, CornerDownLeft, Sun, Sunrise, CalendarRange, CalendarDays, Circle } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { PRIORITY_META } from "@/components/status-badge";
import { useTasks } from "@/lib/hooks";
import { parseTask, describeDue, type Priority } from "@/lib/parse-task";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EASE = CALM_EASE;

// undefined = follow what was typed; null = explicitly none.
type Override<T> = T | null | undefined;

function presetDates(now: DateTime) {
  const today = now.startOf("day");
  const eod = (d: DateTime) => d.set({ hour: 23, minute: 59 });
  return [
    { key: "today", label: "Today", icon: Sun, at: eod(today) },
    { key: "tomorrow", label: "Tomorrow", icon: Sunrise, at: eod(today.plus({ days: 1 })) },
    { key: "weekend", label: "Weekend", icon: CalendarRange, at: eod(today.weekday >= 6 ? today : today.set({ weekday: 6 })) },
    { key: "nextweek", label: "Next week", icon: CalendarDays, at: today.plus({ weeks: 1 }).startOf("week").set({ hour: 9 }) },
  ];
}

/**
 * Quick add, rebuilt: type it the way you'd say it — "essay due friday
 * 5pm high priority" — and the date and priority lift out of the title
 * into chips as you type (instantly, no AI). Or tap a date and a
 * priority. Return adds it.
 */
export function QuickAddDialog({ open, onOpenChange }: Props) {
  const { mutate } = useTasks();
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [dueOverride, setDueOverride] = useState<Override<DateTime>>(undefined);
  const [priorityOverride, setPriorityOverride] = useState<Override<Priority>>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const pickerRef = useRef<HTMLInputElement>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [now] = useState(() => DateTime.now());

  useEffect(() => {
    if (open && resetTimer.current) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
  }, [open]);
  useEffect(() => () => { if (resetTimer.current) clearTimeout(resetTimer.current); }, []);

  const parsed = useMemo(() => parseTask(text), [text]);
  const due = dueOverride === undefined ? parsed.due : dueOverride;
  const priority = priorityOverride === undefined ? parsed.priority : priorityOverride;
  const title = (parsed.title || text).trim();
  const presets = presetDates(now);
  const activePreset = due ? presets.find((p) => p.at.toMillis() === due.toMillis())?.key : null;

  function reset() {
    setText("");
    setNotes("");
    setShowNotes(false);
    setDueOverride(undefined);
    setPriorityOverride(undefined);
  }

  function resetAfterClose() {
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      resetTimer.current = null;
      reset();
    }, afterDialogExitMs());
  }

  async function submit() {
    if (!title || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: notes.trim() || null,
          dueAt: due ? due.toUTC().toISO() : null,
          priority: priority ?? null,
        }),
      });
      if (!res.ok) throw new Error();
      const made = await res.json().catch(() => null);
      if (made?.task?.id) signal({ name: "task-created", id: made.task.id });
      void mutate();
      toast.success(due ? `Added, ${describeDue(due).toLowerCase()}` : "Task added");
      onOpenChange(false);
      resetAfterClose();
    } catch {
      toast.error("Couldn't add that task");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) resetAfterClose();
      }}
    >
      <DialogContent showClose={false} className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">New task</DialogTitle>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {/* The task, written like a sentence. */}
          <div className="px-5 pb-3 pt-5 sm:px-6">
            <div className="flex items-start gap-3">
              <Circle className="mt-[7px] size-[22px] shrink-0 text-foreground-subtle" strokeWidth={1.75} />
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
                }}
                placeholder="What do you need to do?"
                aria-label="Task"
                className="min-w-0 flex-1 bg-transparent py-1 text-[20px] font-semibold tracking-tight text-foreground outline-none placeholder:font-medium placeholder:text-foreground-subtle"
              />
            </div>

            {/* What Docket understood — tap ✕ to drop it. */}
            <div className="ml-[34px] flex min-h-7 flex-wrap items-center gap-1.5 pt-1.5">
              <AnimatePresence initial={false} mode="popLayout">
                {due && (
                  <Chip key="due" onClear={() => setDueOverride(null)} icon={<CalendarClock className="size-3.5" />} tone="var(--accent)">
                    {describeDue(due)}
                  </Chip>
                )}
                {priority && (
                  <Chip
                    key="priority"
                    onClear={() => setPriorityOverride(null)}
                    icon={<Flag className="size-3.5" style={{ fill: "currentColor" }} />}
                    tone={PRIORITY_META[priority].color}
                  >
                    {priority[0].toUpperCase() + priority.slice(1)} priority
                  </Chip>
                )}
                {!due && !priority && !text && (
                  <motion.span key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] text-foreground-subtle">
                    Try &ldquo;essay due friday 5pm high priority&rdquo;
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence initial={false}>
              {showNotes && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: MOTION.content / 1000, ease: EASE }}
                  className="ml-[34px] overflow-hidden"
                >
                  <textarea
                    autoFocus
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes"
                    rows={2}
                    className="field-sizing-content mt-2 max-h-40 min-h-12 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* When + how important, one tap each. */}
          <div className="flex flex-col gap-3 border-t border-border bg-overlay-hover/40 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDueOverride(activePreset === p.key ? null : p.at)}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-[background-color,color,transform,scale] duration-200 active:scale-95",
                    activePreset === p.key ? "glass-tint text-accent-foreground" : "glass-control text-foreground-muted hover:text-foreground"
                  )}
                >
                  <p.icon className="size-3.5" />
                  {p.label}
                </button>
              ))}
              <label
                className={cn(
                  "glass-control flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
                  due && !activePreset ? "text-accent" : "text-foreground-muted hover:text-foreground"
                )}
              >
                <CalendarClock className="size-3.5" />
                Pick…
                <input
                  ref={pickerRef}
                  type="datetime-local"
                  value={due ? due.toFormat("yyyy-LL-dd'T'HH:mm") : ""}
                  onChange={(e) => setDueOverride(e.target.value ? DateTime.fromISO(e.target.value) : null)}
                  onClick={() => pickerRef.current?.showPicker?.()}
                  className="sr-only"
                />
              </label>
            </div>
            <SlidingSegment
              size="sm"
              className="self-start"
              value={priority ?? "none"}
              onChange={(v) => setPriorityOverride(v === "none" ? null : (v as Priority))}
              options={(["none", "low", "medium", "high"] as const).map((p) => ({
                value: p,
                color: p === "none" ? undefined : PRIORITY_META[p].color,
                label: (
                  <>
                    {p !== "none" && <Flag className="size-3" style={{ fill: "currentColor" }} />}
                    {p === "none" ? "No priority" : p[0].toUpperCase() + p.slice(1)}
                  </>
                ),
              }))}
            />
          </div>

          <footer className="flex items-center gap-2 border-t border-border px-5 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className={cn("flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors hover:bg-overlay-hover", showNotes ? "text-accent" : "text-foreground-muted")}
            >
              <AlignLeft className="size-4" /> Notes
            </button>
            <span className="flex-1" />
            <span className="hidden items-center gap-1 text-[12px] text-foreground-subtle sm:flex">
              <CornerDownLeft className="size-3.5" /> to add
            </span>
            <button
              type="submit"
              disabled={!title || submitting}
              className={cn(
                "flex h-10 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-[filter,transform,scale,opacity] duration-200 active:scale-[0.97]",
                title ? "glass-tint text-accent-foreground hover:brightness-105" : "glass-control text-foreground-subtle"
              )}
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Add task
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Chip({ children, icon, tone, onClear }: { children: React.ReactNode; icon: React.ReactNode; tone: string; onClear: () => void }) {
  return (
    <motion.span
      layout
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={{ duration: MOTION.content / 1000, ease: EASE }}
      className="flex h-7 items-center gap-1.5 rounded-full pl-2.5 pr-1 text-[13px] font-semibold"
      style={{ color: tone, background: `color-mix(in srgb, ${tone} 13%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 25%, transparent)` }}
    >
      {icon}
      {children}
      <button type="button" onClick={onClear} aria-label="Remove" className="flex size-5 items-center justify-center rounded-full opacity-70 transition-opacity hover:bg-black/5 hover:opacity-100">
        <X className="size-3" />
      </button>
    </motion.span>
  );
}
