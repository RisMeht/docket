"use client";
import { afterDialogExitMs, MOTION, CALM_EASE } from "@/lib/motion";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { closeTask, replaceTask } from "@/lib/open-item";
import { AnimatePresence, motion, Reorder, useDragControls } from "framer-motion";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Bell, BookOpen, CalendarClock, Check, ChevronDown, Clock, Copy, Flag, GripVertical, ListChecks, MoreHorizontal, Pause, Play, PlayCircle, Plus, Repeat, Star, Target, Trash2, X } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { playEquippedFx } from "@/lib/rewards/fx";
import { CompleteButton, DialogClose, DueTile, IconButton, MoreDetailsButton, PropChip, SectionLabel, SmoothHeight, useMoreDetails } from "@/components/detail/parts";
import { Collapse } from "@/components/motion/presence";
import { RichNotes } from "@/components/detail/rich-notes";
import { LinksEditor } from "@/components/task/task-links";
import { openFocusRoom } from "@/components/focus/focus-room";
import { useCourses, useLists, useMe, useTasks } from "@/lib/hooks";
import { useLastDefined } from "@/lib/use-last-defined";
import { PRIORITY_META } from "@/components/status-badge";
import { REPEAT_LABEL, type Repeat as RepeatRule } from "@/lib/task-repeat";
import { formatClock, formatMinutes, isActiveNow, startFocus, stopFocus, useFocus, useFocusElapsed } from "@/components/task/focus-timer";
import { cn } from "@/lib/utils";
import { reminderOptions } from "@/lib/task-reminders";
import type { TaskDTO } from "@/lib/types";
import { sendOrQueue } from "@/lib/outbox";

type Step = TaskDTO["subtasks"][number];
type Patch = Partial<Omit<TaskDTO, "subtasks">> & { subtasks?: Step[] | null };
type Save = (p: Patch & { addFocusMinutes?: number }) => Promise<void>;

const toLocalInput = (iso: string | null, tz: string) => (iso ? DateTime.fromISO(iso).setZone(tz).toFormat("yyyy-MM-dd'T'HH:mm") : "");
const fromLocalInput = (v: string, tz: string) => (v ? DateTime.fromISO(v, { zone: tz }).toUTC().toISO() : null);
const iso = (d: DateTime) => d.set({ second: 0, millisecond: 0 }).toUTC().toISO();
const newId = () => Math.random().toString(36).slice(2, 10);
const STEP_TIMES = [5, 10, 15, 20, 30, 45, 60, 90];
const ESTIMATES = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240];
const PRIORITIES: { key: "low" | "medium" | "high" | null; label: string }[] = [
  { key: null, label: "None" },
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
];

/** Opens a task from the URL (?task=<id>) anywhere in the app, the same way
 * assignments open with ?assignment=. Laid out like the assignment window:
 * a header with the one main action, the work on the left (steps, notes),
 * and the details on the right (when, priority, reminder, focus). */
function TaskDeepLinkInner() {
  const timezone = useMe().data?.user?.timezone ?? "America/New_York";
  const params = useSearchParams();
  const id = params.get("task");
  const { tasks, mutate } = useTasks();
  const current = id ? tasks.find((t) => t.id === id) : undefined;
  const task = useLastDefined(current);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const close = closeTask;

  async function saveTask(taskId: string, patch: Patch & { addFocusMinutes?: number }) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { addFocusMinutes, ...visible } = patch;
    await mutate(
      async (cur) => {
        const res = await sendOrQueue(`/api/tasks/${taskId}`, "PATCH", patch);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Couldn't save");
        // No signal: kept in the outbox; the change on screen stands.
        if (data.queued) return cur ? { tasks: cur.tasks.map((t) => (t.id === taskId ? ({ ...t, ...visible, subtasks: visible.subtasks ?? t.subtasks, links: visible.links ?? t.links } as TaskDTO) : t)) } : { tasks: [] };
        // The server's copy (a finished repeating task also adds the next one).
        const saved = data.task as TaskDTO;
        const list = cur ? cur.tasks.map((t) => (t.id === saved.id ? saved : t)) : [saved];
        return { tasks: data.next ? [...list, data.next as TaskDTO] : list };
      },
      {
        optimisticData: (cur) => (cur ? { tasks: cur.tasks.map((t) => (t.id === taskId ? ({ ...t, ...visible, subtasks: visible.subtasks ?? t.subtasks, links: visible.links ?? t.links } as TaskDTO) : t)) } : { tasks: [] }),
        rollbackOnError: true,
        // The server copy above is the truth; no re-read of every task.
        revalidate: false,
      }
    ).catch((err) => toast.error(err instanceof Error ? err.message : "Couldn't save"));
  }

  // Mark done: the button fills and ticks, the window glides closed, and
  // only then is it saved (saving can move the row, e.g. off Today).
  function complete() {
    if (!task || completingId) return;
    const taskId = task.id;
    if (task.completed) return void saveTask(taskId, { completed: false });
    setCompletingId(taskId);
    playEquippedFx(document.querySelector("[role=dialog] [data-complete-btn]"));
    timers.current.push(
      setTimeout(close, 620),
      setTimeout(() => {
        // A list showing this task (Today) checks it off itself, so the row
        // shows done and folds away like any other check-off; otherwise save.
        const ev = new CustomEvent("docket:complete-task", { detail: { id: taskId }, cancelable: true });
        window.dispatchEvent(ev);
        if (!ev.defaultPrevented) void saveTask(taskId, { completed: true });
        setCompletingId(null);
      }, 620 + afterDialogExitMs())
    );
  }

  // Delete with a few seconds to undo: hidden at once, deleted after.
  function remove() {
    if (!task) return;
    const taskId = task.id;
    close();
    void mutate((cur) => (cur ? { tasks: cur.tasks.filter((t) => t.id !== taskId) } : cur), { revalidate: false });
    const commit = () => {
      window.removeEventListener("pagehide", commit);
      void sendOrQueue(`/api/tasks/${taskId}`, "DELETE", undefined, { keepalive: true }).then((r) => { if (r.status !== 202) void mutate(); });
    };
    const timer = setTimeout(commit, 5000);
    window.addEventListener("pagehide", commit);
    toast("Task deleted", {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          clearTimeout(timer);
          window.removeEventListener("pagehide", commit);
          void mutate();
        },
      },
    });
  }

  async function duplicate() {
    if (!task) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${task.title} (copy)`,
        description: task.description,
        dueAt: task.dueAt,
        priority: task.priority,
        listId: task.listId,
        subtasks: task.subtasks.map((s) => ({ ...s, id: newId(), done: false })),
        courseId: task.courseId,
        repeat: task.repeat,
        estimateMinutes: task.estimateMinutes,
        links: task.links,
      }),
    });
    if (!res.ok) return void toast.error("Couldn't duplicate");
    const { task: copy } = await res.json();
    await mutate();
    toast.success("Duplicated");
    replaceTask(copy.id);
  }

  const completing = !!task && completingId === task.id;

  return (
    <Dialog open={!!current} onOpenChange={(v) => !v && close()}>
      <DialogContent
        detents
        className={cn(
          "assignment-detail-window flex max-h-[90dvh] w-full max-w-2xl flex-col gap-0 overflow-y-auto p-0 lg:h-[min(86dvh,820px)] lg:max-w-[1040px] lg:overflow-hidden",
          completing && "done-closing"
        )}
        showClose={false}
      >
        {task && (
          <TaskBody
            key={task.id}
            task={task}
            timezone={timezone}
            completing={completing}
            save={(p) => saveTask(task.id, p)}
            complete={complete}
            remove={remove}
            duplicate={duplicate}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function TaskDeepLink() {
  return (
    <Suspense>
      <TaskDeepLinkInner />
    </Suspense>
  );
}

function TaskBody({ task, timezone, completing, save, complete, remove, duplicate }: { task: TaskDTO; timezone: string; completing: boolean; save: Save; complete: () => void; remove: () => void; duplicate: () => void }) {
  const { courses } = useCourses();
  const { lists } = useLists();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.description ?? "");
  const [savedNotes, setSavedNotes] = useState(task.description ?? "");
  // "Break it into steps" lives in the ••• menu; the steps list runs it.
  const suggestSteps = useRef<(() => void) | null>(null);
  const [more, toggleMore] = useMoreDetails();
  const focusRunning = useFocus()?.taskId === task.id;
  const detailsFilled = task.status === "doing" || !!task.priority || !!task.courseId || !!task.listId || !!task.repeat || !!task.estimateMinutes;
  const linksFilled = task.links.length > 0;
  const reminderFilled = !!task.reminderAt;
  const course = courses.find((c) => c.id === task.courseId);
  const color = course?.color ?? "var(--accent)";
  const steps = task.subtasks;
  const doneSteps = steps.filter((s) => s.done).length;
  const focused = task.focusMinutes ?? 0;
  const focusFilled = focused > 0 || focusRunning;
  const due = task.dueAt ? DateTime.fromISO(task.dueAt).setZone(timezone) : null;
  const overdue = !!due && !task.completed && due < DateTime.now();
  const dueRelative = due && !task.completed ? `${overdue ? "Was due" : "Due"} ${due.toRelative({ style: "long" })}` : null;

  // Text fields save a moment after you stop typing, and on close.
  const pending = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function queue(p: Patch) {
    pending.current = { ...pending.current, ...p };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  }
  function flush() {
    if (timer.current) clearTimeout(timer.current);
    const p = pending.current;
    pending.current = {};
    if (Object.keys(p).length) {
      void save(p);
      if ("description" in p) setSavedNotes(p.description ?? "");
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  return (
    <>
      <header className="relative shrink-0 overflow-hidden border-b border-border px-6 pb-5 pt-5 sm:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 9%, transparent), transparent 85%)` }} />
        <div className={cn("done-bar absolute inset-x-0 top-0 h-1 bg-[#22c55e]", completing && "is-on")} />

        <div className="relative flex items-center justify-between gap-3">
          <span
            className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-semibold"
            style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, color: `color-mix(in srgb, ${color} 72%, var(--foreground))` }}
          >
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-white" style={{ background: color }}>
              {course ? <span className="text-[11px] font-semibold">{(course.courseCode ?? course.name).replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/)[0]?.slice(0, 6) || "•"}</span> : <Check className="size-3" strokeWidth={3} />}
            </span>
            <span className="truncate">{course ? course.name : `Task${task.listId ? ` · ${lists.find((l) => l.id === task.listId)?.name ?? ""}` : ""}`}</span>
          </span>
          <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">
            <IconButton label={task.starred ? "Unstar" : "Star"} onClick={() => save({ starred: !task.starred })} className={task.starred ? "text-warning" : undefined}>
              <Star className={cn("size-[17px] transition-transform duration-300", task.starred && "scale-110 fill-warning")} />
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="More" title="More" className="flex size-9 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,transform,scale] duration-200 hover:bg-overlay-hover hover:text-foreground active:scale-90">
                  <MoreHorizontal className="size-[18px]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {!task.completed && (
                  <DropdownMenuItem onClick={() => suggestSteps.current?.()}>
                    <ListChecks className="size-4" /> {steps.length ? "Suggest more steps" : "Break it into steps"}
                  </DropdownMenuItem>
                )}
                {!task.completed && (
                  <DropdownMenuItem onClick={() => openFocusRoom("task", task.id)}>
                    <Clock className="size-4" /> Focus timer
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={duplicate}>
                  <Copy className="size-4" /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={remove} className="text-danger focus:text-danger">
                  <Trash2 className="size-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DialogClose />
          </div>
        </div>

        <DialogTitle asChild>
          <textarea
            value={title}
            rows={1}
            onChange={(e) => {
              setTitle(e.target.value.replace(/\n/g, " "));
              if (e.target.value.trim()) queue({ title: e.target.value.trim() });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
                flush();
              }
            }}
            onBlur={flush}
            aria-label="Task name"
            className={cn(
              "field-sizing-content relative mt-3.5 w-full max-w-[40ch] resize-none bg-transparent text-balance text-[24px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground outline-none sm:text-[32px]",
              task.completed && "text-foreground-subtle line-through"
            )}
          />
        </DialogTitle>

        <div className="relative mt-5 flex flex-wrap items-center gap-x-3 gap-y-2.5">
          <CompleteButton done={task.completed} completing={completing} onClick={complete} doneLabel="Done · undo" />
          <div className="flex flex-wrap items-center gap-1.5">
            {task.status === "doing" && !task.completed && (
              <PropChip tone="var(--accent)">
                <PlayCircle className="size-3.5" />
                In progress
              </PropChip>
            )}
            {dueRelative && (
              <PropChip tone={overdue ? "var(--danger)" : undefined}>
                <CalendarClock className="size-3.5" />
                {dueRelative}
              </PropChip>
            )}
            {task.priority && (
              <PropChip tone={PRIORITY_META[task.priority].color}>
                <Flag className="size-3" style={{ fill: "currentColor" }} />
                {PRIORITY_META[task.priority].label}
              </PropChip>
            )}
            {task.repeat && (
              <PropChip>
                <Repeat className="size-3.5" />
                {REPEAT_LABEL[task.repeat]}
              </PropChip>
            )}
            {steps.length > 0 && (
              <PropChip>
                <ListChecks className="size-3.5" />
                {doneSteps}/{steps.length} steps
              </PropChip>
            )}
            {(task.estimateMinutes || focused > 0) && (
              <PropChip>
                <Clock className="size-3.5" />
                {focused > 0 ? `${formatMinutes(focused)} focused` : ""}
                {task.estimateMinutes ? `${focused > 0 ? " of " : ""}${formatMinutes(task.estimateMinutes)}` : ""}
              </PropChip>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 overflow-x-hidden px-6 py-6 sm:px-8 lg:overflow-y-auto lg:overscroll-contain">
          <StepsSection task={task} title={title} notes={notes} save={save} complete={complete} suggestRef={suggestSteps} />
          {/* Notes under the steps, on the same page. */}
          <section className="mt-8">
            <div className="mb-3 flex min-h-8 items-center">
              <SectionLabel>Notes</SectionLabel>
            </div>
            <RichNotes
              title={title}
              value={notes}
              onChange={(v) => {
                setNotes(v);
                queue({ description: v.trim() ? v : null });
              }}
              onBlur={flush}
              saved={(notes.trim() ? notes : "") === (savedNotes ?? "")}
              placeholder={"Details, links, what to bring…\n[ ] First thing"}
            />
          </section>
        </div>

        <aside className="flex flex-col gap-5 border-t border-border bg-overlay-hover/40 px-6 py-6 sm:px-8 lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-t-0 lg:px-6">
          <WhenSection task={task} due={due} timezone={timezone} color={color} overdue={overdue} relative={dueRelative} save={save} />

          {/* The rest is folded away until it's used: anything filled in
              stays in view. */}
          {!(detailsFilled && linksFilled && reminderFilled && focusFilled) && (
            <MoreDetailsButton open={more} onClick={toggleMore} className="-my-2" />
          )}
          <AnimatePresence initial={false}>
          {(more || detailsFilled) && (
          <Collapse key="details">
          <section className="glass-control flex flex-col gap-1 rounded-[var(--radius-xl)] p-4">
          <h3 className="text-[15px] font-semibold text-foreground">Details</h3>
          {/* Folded, only what's filled in shows (3.25.7); More details
              opens every row. */}
          {!task.completed && (more || task.status === "doing") && (
            <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[14px]">
              <span className="shrink-0 text-foreground-subtle">Status</span>
              <SlidingSegment
                className="min-w-0"
                size="sm"
                value={task.status ?? "todo"}
                onChange={(v) => save({ status: v === "doing" ? "doing" : null })}
                options={[
                  { value: "todo", label: "Not started" },
                  { value: "doing", color: "var(--accent)", label: <><PlayCircle className="size-3" />In progress</> },
                ]}
              />
            </div>
          )}
          {(more || !!task.priority) && (
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[14px]">
            <span className="shrink-0 text-foreground-subtle">Priority</span>
            <SlidingSegment
              className="min-w-0"
              size="sm"
              value={task.priority ?? "none"}
              onChange={(v) => save({ priority: v === "none" ? null : (v as "low" | "medium" | "high") })}
              options={PRIORITIES.map((p) => ({
                value: p.key ?? "none",
                color: p.key ? PRIORITY_META[p.key].color : undefined,
                label: (
                  <>
                    {p.key ? <Flag className="size-3" style={{ fill: "currentColor" }} /> : null}
                    {p.label}
                  </>
                ),
              }))}
            />
          </div>
          )}

          <DetailRows task={task} save={save} all={more} />
          </section>
          </Collapse>
          )}
          {(more || linksFilled) && (
          <Collapse key="links">
          <section className="glass-control rounded-[var(--radius-xl)] p-4 pb-2">
            <h3 className="mb-1.5 flex items-baseline gap-2 text-[15px] font-semibold text-foreground">
              Links
              {task.links.length > 0 && <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{task.links.length}</span>}
            </h3>
            <LinksEditor links={task.links} onChange={(links) => save({ links })} />
          </section>
          </Collapse>
          )}
          {(more || reminderFilled) && <Collapse key="reminder"><ReminderCard task={task} due={due} timezone={timezone} save={save} /></Collapse>}
          {(more || focusFilled) && <Collapse key="focus"><FocusCard task={task} save={save} /></Collapse>}
          </AnimatePresence>
        </aside>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Steps */

function StepsSection({ task, title, notes, save, complete, suggestRef }: { task: TaskDTO; title: string; notes: string; save: Save; complete: () => void; suggestRef: React.MutableRefObject<(() => void) | null> }) {
  // Steps are edited locally and saved as a whole list. A fresh copy from the
  // server replaces the local one (reset while rendering, not in an effect).
  const [items, setItems] = useState<Step[]>(task.subtasks);
  const [synced, setSynced] = useState(task.subtasks);
  if (synced !== task.subtasks) {
    setSynced(task.subtasks);
    setItems(task.subtasks);
  }
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    const id = focusNext.current;
    if (!id) return;
    const el = inputs.current.get(id);
    if (el) {
      focusNext.current = null;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });

  const [newStep, setNewStep] = useState("");
  const [askDone, setAskDone] = useState(false);
  const [ai, setAi] = useState<{ loading: boolean; steps: { title: string; minutes: number | null }[] | null }>({ loading: false, steps: null });

  const real = items.filter((s) => s.title.trim());
  const done = real.filter((s) => s.done).length;
  const leftMinutes = real.filter((s) => !s.done).reduce((n, s) => n + (s.minutes ?? 0), 0);

  function commit(next: Step[]) {
    setItems(next);
    void save({ subtasks: next.filter((s) => s.title.trim()) });
  }
  function toggle(id: string) {
    const next = items.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
    commit(next);
    const nowReal = next.filter((s) => s.title.trim());
    const justFinished = nowReal.length > 0 && nowReal.every((s) => s.done) && !items.find((s) => s.id === id)?.done;
    setAskDone(justFinished && !task.completed);
  }
  function rename(id: string, value: string) {
    setItems((cur) => cur.map((s) => (s.id === id ? { ...s, title: value } : s)));
  }
  function insertAfter(id: string) {
    const at = items.findIndex((s) => s.id === id);
    const step = { id: newId(), title: "", done: false, minutes: null };
    const next = [...items.slice(0, at + 1), step, ...items.slice(at + 1)];
    commit(next);
    focusNext.current = step.id;
  }
  function removeStep(id: string, focusPrev: boolean) {
    const at = items.findIndex((s) => s.id === id);
    const next = items.filter((s) => s.id !== id);
    commit(next);
    if (focusPrev && at > 0) focusNext.current = items[at - 1].id;
  }
  function addStep() {
    const t = newStep.trim();
    if (!t) return;
    commit([...items, { id: newId(), title: t, done: false, minutes: null }]);
    setNewStep("");
  }

  async function suggest() {
    setAi({ loading: true, steps: null });
    try {
      const res = await fetch("/api/ai/task-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, title, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't come up with steps");
      setAi({ loading: false, steps: data.steps });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't come up with steps");
      setAi({ loading: false, steps: null });
    }
  }
  useEffect(() => {
    suggestRef.current = () => { if (!ai.loading) void suggest(); };
  });
  function takeSuggestion(i: number) {
    const s = ai.steps?.[i];
    if (!s) return;
    commit([...items, { id: newId(), title: s.title, done: false, minutes: s.minutes }]);
    setAi((cur) => ({ ...cur, steps: cur.steps?.filter((_, j) => j !== i) ?? null }));
  }
  function takeAll() {
    if (!ai.steps?.length) return;
    commit([...items, ...ai.steps.map((s) => ({ id: newId(), title: s.title, done: false, minutes: s.minutes }))]);
    setAi({ loading: false, steps: null });
  }

  return (
    <section>
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {real.length > 0 && <ProgressRing value={done / real.length} />}
          <SectionLabel>
            Steps
            {real.length > 0 && (
              <span className="ml-2 font-normal text-foreground-subtle">
                · {done} of {real.length}
                {leftMinutes > 0 ? ` · about ${formatMinutes(leftMinutes)} left` : ""}
              </span>
            )}
          </SectionLabel>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {(ai.loading || ai.steps) && (
          <motion.div key="ai" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }} className="overflow-hidden">
            <div className="ai-summary relative mb-4 rounded-[16px] px-4 pb-3 pt-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-accent">
                  <AskMark className="size-3.5" thinking={ai.loading} />
                  {ai.loading ? "Thinking it through…" : "Suggested steps · tap to add"}
                </span>
                {!ai.loading && (
                  <div className="-mr-1.5 flex items-center gap-1">
                    {!!ai.steps?.length && (
                      <button onClick={takeAll} className="h-7 rounded-full bg-accent px-3 text-[12px] font-semibold text-accent-foreground transition-[filter] hover:brightness-105">
                        Add all
                      </button>
                    )}
                    <button onClick={() => setAi({ loading: false, steps: null })} aria-label="Dismiss" className="flex size-7 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground">
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <SmoothHeight>
                {ai.loading ? (
                  <div className="flex flex-col gap-2 py-1">
                    <span className="ai-shimmer h-3 w-[86%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[70%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[78%] rounded-full" />
                  </div>
                ) : (
                  <ul className="flex flex-col">
                    <AnimatePresence initial={false}>
                      {ai.steps?.map((s, i) => (
                        <motion.li key={s.title} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, height: 0 }}>
                          <button onClick={() => takeSuggestion(i)} className="group flex w-full items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 text-left text-[14px] text-foreground transition-colors hover:bg-overlay-hover">
                            <Plus className="size-4 shrink-0 text-accent transition-transform group-hover:scale-110" />
                            <span className="min-w-0 flex-1">{s.title}</span>
                            {s.minutes ? <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{formatMinutes(s.minutes)}</span> : null}
                          </button>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                    {ai.steps?.length === 0 && <li className="px-1.5 py-1 text-[13px] text-foreground-subtle">All added.</li>}
                  </ul>
                )}
              </SmoothHeight>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Reorder.Group axis="y" values={items} onReorder={setItems} className="flex flex-col">
        {items.map((s) => (
          <StepRow
            key={s.id}
            step={s}
            inputRef={(el) => {
              if (el) inputs.current.set(s.id, el);
              else inputs.current.delete(s.id);
            }}
            onToggle={() => toggle(s.id)}
            onRename={(v) => rename(s.id, v)}
            onCommit={() => {
              const cur = itemsRef.current.find((x) => x.id === s.id);
              if (!cur) return;
              if (!cur.title.trim()) removeStep(s.id, false);
              else commit(itemsRef.current);
            }}
            onEnter={() => insertAfter(s.id)}
            onBackspaceEmpty={() => removeStep(s.id, true)}
            onMinutes={(m) => commit(items.map((x) => (x.id === s.id ? { ...x, minutes: m } : x)))}
            onRemove={() => removeStep(s.id, false)}
            onDragEnd={() => commit(itemsRef.current)}
          />
        ))}
      </Reorder.Group>

      <div className="mt-1 flex items-center gap-2.5 rounded-[12px] px-1.5">
        <Plus className="size-4 shrink-0 text-foreground-subtle" />
        <input
          value={newStep}
          onChange={(e) => setNewStep(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addStep()}
          onBlur={addStep}
          placeholder={items.length ? "Add a step" : "Add the first step"}
          className="h-10 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle"
        />
      </div>

      <AnimatePresence initial={false}>
        {askDone && (
          <motion.div key="ask" initial={{ opacity: 0, y: 6, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }} className="overflow-hidden">
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[14px] bg-success-soft px-4 py-3">
              <span className="flex-1 text-[14px] font-semibold text-success">All steps done. Mark the task done?</span>
              <button onClick={() => setAskDone(false)} className="h-8 rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                Not yet
              </button>
              <button
                onClick={() => {
                  setAskDone(false);
                  complete();
                }}
                className="h-8 rounded-full bg-success px-3.5 text-[13px] font-semibold text-white"
              >
                Mark done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function StepRow({
  step,
  inputRef,
  onToggle,
  onRename,
  onCommit,
  onEnter,
  onBackspaceEmpty,
  onMinutes,
  onRemove,
  onDragEnd,
}: {
  step: Step;
  inputRef: (el: HTMLInputElement | null) => void;
  onToggle: () => void;
  onRename: (v: string) => void;
  onCommit: () => void;
  onEnter: () => void;
  onBackspaceEmpty: () => void;
  onMinutes: (m: number | null) => void;
  onRemove: () => void;
  onDragEnd: () => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={step}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      className="group relative flex items-center gap-1.5 rounded-[12px] py-1 pr-1 transition-colors hover:bg-overlay-hover"
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 28px -12px rgba(0,0,0,0.35)", backgroundColor: "var(--surface)" }}
    >
      <button
        type="button"
        aria-label="Drag to reorder"
        onPointerDown={(e) => controls.start(e)}
        className="flex h-7 w-4 shrink-0 cursor-grab touch-none items-center justify-center text-foreground-subtle opacity-0 transition-opacity active:cursor-grabbing group-hover:opacity-100 [@media(hover:none)]:opacity-60"
      >
        <GripVertical className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-label={step.done ? "Mark step not done" : "Mark step done"}
        className={cn(
          "flex size-[20px] shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform,scale] duration-200 active:scale-90",
          step.done ? "border-success bg-success text-white" : "border-border-strong hover:border-success"
        )}
      >
        {step.done && <Check className="size-3" strokeWidth={3} />}
      </button>
      <input
        ref={inputRef}
        value={step.title}
        onChange={(e) => onRename(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          } else if (e.key === "Backspace" && !e.currentTarget.value) {
            e.preventDefault();
            onBackspaceEmpty();
          }
        }}
        placeholder="Step"
        className={cn("ml-1.5 h-8 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-foreground-subtle", step.done && "text-foreground-subtle line-through")}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-semibold tabular-nums transition-[opacity,background-color]",
              step.minutes ? "bg-overlay-hover text-foreground-muted" : "text-foreground-subtle opacity-0 hover:bg-overlay-hover group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-60"
            )}
            aria-label="How long this step takes"
          >
            <Clock className="size-3.5" />
            {step.minutes ? formatMinutes(step.minutes) : null}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[140px]">
          {STEP_TIMES.map((m) => (
            <DropdownMenuItem key={m} onSelect={() => onMinutes(m)}>
              {formatMinutes(m)}
              {step.minutes === m && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          ))}
          {step.minutes ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onMinutes(null)}>No time</DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <button type="button" onClick={onRemove} aria-label="Remove step" className="flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100 [@media(hover:none)]:opacity-60">
        <X className="size-3.5" />
      </button>
    </Reorder.Item>
  );
}

function ProgressRing({ value, size = 22 }: { value: number; size?: number }) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="3" />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={value >= 1 ? "var(--success)" : "var(--accent)"}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
        transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
      />
    </svg>
  );
}

/* ----------------------------------------------------------------- When */

function WhenSection({ task, due, timezone, color, overdue, relative, save }: { task: TaskDTO; due: DateTime | null; timezone: string; color: string; overdue: boolean; relative: string | null; save: Save }) {
  const [picking, setPicking] = useState(false);
  // The quick dates show when you tap the date (and close once one is picked).
  const [editing, setEditing] = useState(false);
  const now = DateTime.now().setZone(timezone);
  // Quick dates keep the time you already chose; otherwise a sensible one.
  const at = (d: DateTime, h: number, m: number) => (due ? d.set({ hour: due.hour, minute: due.minute }) : d.set({ hour: h, minute: m }));
  const saturday = now.plus({ days: (6 - now.weekday + 7) % 7 || (now.weekday === 6 ? 7 : 0) });
  const quick: { label: string; when: DateTime }[] = [
    { label: "Today", when: now.set({ hour: 23, minute: 59 }) },
    ...(now.hour < 21 ? [{ label: "Tonight", when: now.set({ hour: 21, minute: 0 }) }] : []),
    { label: "Tomorrow", when: at(now.plus({ days: 1 }), 23, 59) },
    { label: now.weekday >= 6 ? "Next weekend" : "This weekend", when: at(now.weekday >= 6 ? saturday.plus({ days: 7 }) : saturday, 12, 0) },
    { label: "Next week", when: at(now.plus({ weeks: 1 }).startOf("week"), 9, 0) },
  ];
  return (
    <section>
      <button type="button" aria-expanded={editing} onClick={() => { setEditing((v) => !v); setPicking(false); }} className="flex w-full rounded-[18px] text-left transition-[scale] active:scale-[0.99]">
        <DueTile due={due} color={color} overdue={overdue} relative={relative} empty="No due date yet. Tap to add one.">
          <ChevronDown className={cn("mr-1 size-4 shrink-0 text-foreground-subtle transition-transform duration-200", editing && "rotate-180")} />
        </DueTile>
      </button>
      <AnimatePresence initial={false}>
      {editing && (
      <Collapse key="dates">
      <div className="flex flex-wrap gap-1.5 pt-3">
        {quick.map((q) => {
          const on = !!due && due.hasSame(q.when, "day") && (q.label !== "Tonight" || due.hour === 21);
          return (
            <button
              key={q.label}
              onClick={() => { save({ dueAt: iso(q.when) }); setEditing(false); }}
              className={cn(
                "h-8 rounded-full px-3 text-[13px] font-semibold transition-colors",
                on ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted hover:bg-overlay-hover-strong hover:text-foreground"
              )}
            >
              {q.label}
            </button>
          );
        })}
        <button
          onClick={() => setPicking((v) => !v)}
          className={cn("flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-colors", picking ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
        >
          <CalendarClock className="size-3.5" /> Pick
        </button>
        {due && (
          <button onClick={() => { save({ dueAt: null }); setEditing(false); }} className="h-8 rounded-full px-2.5 text-[13px] font-semibold text-foreground-subtle hover:text-danger">
            Clear
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {picking && (
          <motion.div key="pick" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: MOTION.content / 1000 }} className="overflow-hidden">
            <input
              type="datetime-local"
              value={toLocalInput(task.dueAt, timezone)}
              onChange={(e) => save({ dueAt: fromLocalInput(e.target.value, timezone) })}
              className="glass-field mt-2 h-10 w-full rounded-[12px] px-3 text-[13px] outline-none"
            />
          </motion.div>
        )}
      </AnimatePresence>
      </Collapse>
      )}
      </AnimatePresence>
      {task.repeat && <p className="mt-2 text-[12px] text-foreground-subtle">{due ? "When you finish it, the next one appears on its next date." : "Give it a due date so it knows when to come back."}</p>}
    </section>
  );
}

/* -------------------------------------------------------------- Details */

function DetailRows({ task, save, all }: { task: TaskDTO; save: Save; all: boolean }) {
  const { courses } = useCourses();
  const { lists } = useLists();
  const course = courses.find((c) => c.id === task.courseId);
  const list = lists.find((l) => l.id === task.listId);
  const stepTotal = task.subtasks.reduce((n, s) => n + (s.minutes ?? 0), 0);
  return (
    <section className="flex flex-col">
      {(all || !!task.courseId) && <Row icon={BookOpen} label="Class" value={course ? <span className="flex min-w-0 items-center gap-1.5"><span className="size-2 shrink-0 rounded-full" style={{ background: course.color }} /><span className="truncate">{course.courseCode ?? course.name}</span></span> : "None"}>
        <DropdownMenuItem onSelect={() => save({ courseId: null })}>No class</DropdownMenuItem>
        <DropdownMenuSeparator />
        {courses
          .filter((c) => c.isActive && !c.archived)
          .map((c) => (
            <DropdownMenuItem key={c.id} onSelect={() => save({ courseId: c.id })}>
              <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
              <span className="truncate">{c.courseCode ?? c.name}</span>
              {c.id === task.courseId && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          ))}
      </Row>}
      {(all || !!task.listId) && <Row icon={ListChecks} label="List" value={list?.name ?? "None"}>
        <DropdownMenuItem onSelect={() => save({ listId: null })}>No list</DropdownMenuItem>
        {lists.length > 0 && <DropdownMenuSeparator />}
        {lists.map((l) => (
          <DropdownMenuItem key={l.id} onSelect={() => save({ listId: l.id })}>
            {l.name}
            {l.id === task.listId && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        ))}
      </Row>}
      {(all || !!task.repeat) && <Row icon={Repeat} label="Repeat" value={task.repeat ? REPEAT_LABEL[task.repeat] : "Never"}>
        <DropdownMenuItem onSelect={() => save({ repeat: null })}>Doesn&apos;t repeat</DropdownMenuItem>
        <DropdownMenuSeparator />
        {(Object.keys(REPEAT_LABEL) as RepeatRule[]).map((r) => (
          <DropdownMenuItem key={r} onSelect={() => save({ repeat: r })}>
            {REPEAT_LABEL[r]}
            {r === task.repeat && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        ))}
      </Row>}
      {(all || !!task.estimateMinutes) && <Row icon={Target} label="Time it takes" value={task.estimateMinutes ? formatMinutes(task.estimateMinutes) : "Not set"}>
        {stepTotal > 0 && stepTotal !== task.estimateMinutes && (
          <>
            <DropdownMenuItem onSelect={() => save({ estimateMinutes: Math.min(stepTotal, 24 * 60) })}>
              <ListChecks className="size-3.5" /> Steps add up to {formatMinutes(stepTotal)}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {ESTIMATES.map((m) => (
          <DropdownMenuItem key={m} onSelect={() => save({ estimateMinutes: m })}>
            {formatMinutes(m)}
            {m === task.estimateMinutes && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        ))}
        {task.estimateMinutes ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => save({ estimateMinutes: null })}>No estimate</DropdownMenuItem>
          </>
        ) : null}
      </Row>}
    </section>
  );
}

function Row({ icon: Icon, label, value, children }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border/70 text-[14px] last:border-b-0">
      <span className="flex shrink-0 items-center gap-2 text-foreground-subtle">
        <Icon className="size-4" /> {label}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="-mr-2 flex h-8 min-w-0 items-center gap-1 rounded-full px-2.5 font-medium text-foreground transition-colors hover:bg-overlay-hover data-[state=open]:bg-overlay-hover">
            <span className="min-w-0 truncate">{value}</span>
            <ChevronDown className="size-3.5 shrink-0 text-foreground-subtle" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[320px] overflow-y-auto">
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/* ------------------------------------------------------------- Reminder */

function ReminderCard({ task, due, timezone, save }: { task: TaskDTO; due: DateTime | null; timezone: string; save: Save }) {
  const [custom, setCustom] = useState(false);
  const [permission] = useState(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));
  const now = DateTime.now().setZone(timezone);
  const rem = task.reminderAt ? DateTime.fromISO(task.reminderAt).setZone(timezone) : null;
  const upcoming = reminderOptions(due, now);
  const past = !!rem && rem < now;

  return (
    <section className="glass-control rounded-[var(--radius-xl)] p-4">
      <div className="flex items-start gap-3">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", rem && !past ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-subtle")}>
          <Bell className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold tracking-tight text-foreground">{rem ? (past ? "Reminder sent" : `Reminds you ${rem.toFormat(rem.hasSame(now, "day") ? "'today' h:mm a" : "ccc h:mm a")}`) : "Reminder"}</p>
          <p className="text-[12px] text-foreground-subtle">
            {rem ? (past ? rem.toFormat("ccc, LLL d 'at' h:mm a") : `${rem.toRelative()}${due && rem <= due ? " · moves with the due date" : ""}`) : "Get a notification so it doesn't slip."}
          </p>
        </div>
        {rem && (
          <button onClick={() => save({ reminderAt: null })} className="-mr-1 h-7 shrink-0 rounded-full px-2 text-[12px] font-semibold text-foreground-subtle hover:text-danger">
            Clear
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {upcoming.map((o) => {
          const on = !!rem && Math.abs(rem.toMillis() - o.at.toMillis()) < 60_000;
          return (
            <button
              key={o.label}
              onClick={() => save({ reminderAt: iso(o.at) })}
              className={cn("h-8 rounded-full px-3 text-[13px] font-semibold transition-colors", on ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted hover:bg-overlay-hover-strong hover:text-foreground")}
            >
              {o.label}
            </button>
          );
        })}
        <button onClick={() => setCustom((v) => !v)} className={cn("h-8 rounded-full px-3 text-[13px] font-semibold transition-colors", custom ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
          Custom
        </button>
      </div>
      <AnimatePresence initial={false}>
        {custom && (
          <motion.div key="custom" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: MOTION.content / 1000 }} className="overflow-hidden">
            <input type="datetime-local" value={toLocalInput(task.reminderAt, timezone)} onChange={(e) => save({ reminderAt: fromLocalInput(e.target.value, timezone) })} className="glass-field mt-2 h-10 w-full rounded-[12px] px-3 text-[13px] outline-none" />
          </motion.div>
        )}
      </AnimatePresence>
      {rem && !past && permission !== "granted" && (
        <p className="mt-2.5 text-[12px] leading-snug text-foreground-subtle">
          {permission === "unsupported" ? "This browser can't show notifications." : (
            <>
              Turn on notifications in{" "}
              <a href="/settings" className="font-semibold text-accent hover:underline">
                Settings
              </a>{" "}
              to get it.
            </>
          )}
        </p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Focus */

function FocusCard({ task, save }: { task: TaskDTO; save: Save }) {
  const focus = useFocus();
  const running = focus?.taskId === task.id ? focus : null;
  const elapsed = useFocusElapsed(task.id);
  const target = running?.targetSec ?? null;
  const focused = task.focusMinutes ?? 0;
  const estimate = task.estimateMinutes;
  const untilEstimate = estimate ? Math.max(5, estimate - focused) : null;
  const elsewhere = !!focus && focus.taskId !== task.id;

  async function stop(auto = false) {
    const m = await stopFocus();
    await save({ addFocusMinutes: undefined }); // pull in the logged total
    if (auto) {
      // Idle time doesn't count, so a session can end with nothing logged.
      toast.success(m ? `Focus session done · logged ${formatMinutes(m)}` : "Focus session done");
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) new Notification("Focus session done", { body: task.title });
      } catch {}
    } else {
      toast.success(m ? `Logged ${formatMinutes(m)} on this task` : "Timer stopped");
    }
  }

  // The countdown reached zero: stop and log it.
  const finishing = useRef(false);
  useEffect(() => {
    if (elapsed === null || !target || elapsed < target || finishing.current) return;
    finishing.current = true;
    void stop(true).finally(() => {
      finishing.current = false;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, target]);

  const size = 104;
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  const progress = running ? (target ? (elapsed ?? 0) / target : estimate ? (focused * 60 + (elapsed ?? 0)) / (estimate * 60) : 0) : estimate ? focused / estimate : 0;
  const centre = running ? formatClock(target ? Math.max(0, target - (elapsed ?? 0)) : (elapsed ?? 0)) : focused > 0 ? formatMinutes(focused) : "0m";
  // Honest focus: the clock holds while the tab is hidden or nobody's there.
  const away = !!running && elapsed !== null && !isActiveNow();
  const caption = running ? (away ? "paused" : target ? "left" : "so far") : "focused";

  return (
    <section className="glass-control rounded-[var(--radius-xl)] p-4">
      <div className="flex items-center gap-4">
        <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="7" />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={!running && estimate && focused > estimate ? "var(--warning)" : running ? "var(--accent)" : "var(--success)"}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={false}
              animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, progress))) }}
              transition={{ duration: running ? 0.9 : 0.6, ease: running ? "linear" : CALM_EASE }}
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-[20px] font-semibold tabular-nums tracking-[-0.03em] text-foreground">{centre}</span>
            <span className="text-[12px] font-medium text-foreground-subtle">{caption}</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold tracking-tight text-foreground">{running ? "Focusing" : "Focus"}</p>
          <p className="mb-2.5 text-[12px] leading-snug text-foreground-subtle">
            {running
              ? target
                ? `${formatMinutes(Math.round(target / 60))} session · logs itself at the end`
                : "Stop when you're done to log it"
              : estimate
                ? `${formatMinutes(focused)} of ${formatMinutes(estimate)} so far`
                : focused > 0
                  ? "Time logged on this task"
                  : "Time yourself and it's logged here"}
          </p>
          {running ? (
            <button onClick={() => void stop()} className="flex h-9 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-[13px] font-semibold text-background transition-transform active:scale-[0.97]">
              <Pause className="size-4" /> Stop & log
            </button>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => void startFocus(task.id, 25 * 60)} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-accent-foreground transition-transform active:scale-[0.97]">
                <Play className="size-4" /> 25 min
              </button>
              <button
                onClick={() => void startFocus(task.id, untilEstimate ? untilEstimate * 60 : null)}
                className="flex h-9 items-center gap-1.5 rounded-full bg-overlay-hover px-3.5 text-[13px] font-semibold text-foreground-muted transition-colors hover:text-foreground"
              >
                {untilEstimate ? `${formatMinutes(untilEstimate)} left` : "No limit"}
              </button>
            </div>
          )}
          {elsewhere && !running && <p className="mt-2 text-[12px] text-foreground-subtle">Starting here stops the timer on your other task.</p>}
        </div>
      </div>
    </section>
  );
}
