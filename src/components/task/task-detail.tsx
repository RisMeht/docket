"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Bell, BookOpen, CalendarClock, Check, Flag, ListChecks, Pause, Play, Plus, Repeat, Star, Target, Clock as Timer, Trash2, X } from "@/components/icons";
import { useCourses, useLists, useMe, useTasks } from "@/lib/hooks";
import { useLastDefined } from "@/lib/use-last-defined";
import { PRIORITY_META } from "@/components/status-badge";
import { REPEAT_LABEL, type Repeat as RepeatRule } from "@/lib/task-repeat";
import { formatClock, formatMinutes, startFocus, stopFocus, useFocusElapsed } from "@/components/task/focus-timer";
import { cn } from "@/lib/utils";
import type { TaskDTO } from "@/lib/types";

type Patch = Partial<Omit<TaskDTO, "subtasks">> & { subtasks?: TaskDTO["subtasks"] | null };

const toLocalInput = (iso: string | null, tz: string) => (iso ? DateTime.fromISO(iso).setZone(tz).toFormat("yyyy-MM-dd'T'HH:mm") : "");
const fromLocalInput = (v: string, tz: string) => (v ? DateTime.fromISO(v, { zone: tz }).toUTC().toISO() : null);
const newId = () => Math.random().toString(36).slice(2, 10);

/** Opens a task from the URL (?task=<id>) anywhere in the app, the same way
 * assignments open with ?assignment=. */
function TaskDeepLinkInner() {
  const timezone = useMe().data?.user?.timezone ?? "America/New_York";
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const id = params.get("task");
  const { tasks, mutate } = useTasks();
  const current = id ? tasks.find((t) => t.id === id) : undefined;
  const task = useLastDefined(current);

  function close() {
    const next = new URLSearchParams(params.toString());
    next.delete("task");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function save(patch: Patch & { addFocusMinutes?: number }) {
    if (!task) return;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { addFocusMinutes, ...visible } = patch;
    await mutate(
      async (cur) => {
        const res = await fetch(`/api/tasks/${task.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Couldn't save");
        // The server's copy (a finished repeating task also adds the next one).
        const saved = data.task as TaskDTO;
        const list = cur ? cur.tasks.map((t) => (t.id === saved.id ? saved : t)) : [saved];
        return { tasks: data.next ? [...list, data.next as TaskDTO] : list };
      },
      {
        optimisticData: (cur) => (cur ? { tasks: cur.tasks.map((t) => (t.id === task.id ? ({ ...t, ...visible, subtasks: visible.subtasks ?? t.subtasks } as TaskDTO) : t)) } : { tasks: [] }),
        rollbackOnError: true,
        revalidate: "addFocusMinutes" in patch || patch.completed !== undefined,
      }
    ).catch((err) => toast.error(err instanceof Error ? err.message : "Couldn't save"));
  }

  async function remove() {
    if (!task) return;
    close();
    await mutate(
      async (cur) => {
        await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
        return cur ? { tasks: cur.tasks.filter((t) => t.id !== task.id) } : cur;
      },
      { optimisticData: (cur) => (cur ? { tasks: cur.tasks.filter((t) => t.id !== task.id) } : { tasks: [] }), revalidate: true }
    );
    toast.success("Task deleted");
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
        subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
        courseId: task.courseId,
        repeat: task.repeat,
        estimateMinutes: task.estimateMinutes,
      }),
    });
    if (!res.ok) return toast.error("Couldn't duplicate");
    const { task: copy } = await res.json();
    await mutate();
    router.replace(`${pathname}?task=${copy.id}`, { scroll: false });
  }

  return (
    <Dialog open={!!current} onOpenChange={(v) => !v && close()}>
      <DialogContent className="flex max-h-[min(90dvh,860px)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {task && <TaskBody key={task.id} task={task} timezone={timezone} save={save} remove={remove} duplicate={duplicate} close={close} />}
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

function TaskBody({ task, timezone, save, remove, duplicate, close }: { task: TaskDTO; timezone: string; save: (p: Patch & { addFocusMinutes?: number }) => Promise<void>; remove: () => void; duplicate: () => void; close: () => void }) {
  const { courses } = useCourses();
  const { lists } = useLists();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.description ?? "");
  const [newStep, setNewStep] = useState("");
  const course = courses.find((c) => c.id === task.courseId);
  const steps = task.subtasks;
  const doneSteps = steps.filter((s) => s.done).length;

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
    if (Object.keys(p).length) void save(p);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  const setSteps = (next: TaskDTO["subtasks"]) => save({ subtasks: next });
  function addStep() {
    const t = newStep.trim();
    if (!t) return;
    setSteps([...steps, { id: newId(), title: t, done: false }]);
    setNewStep("");
  }

  const elapsed = useFocusElapsed(task.id);
  const focused = task.focusMinutes ?? 0;
  const reminderOptions: { label: string; at: DateTime }[] = [];
  if (task.dueAt) {
    reminderOptions.push({ label: "1 hour before due", at: DateTime.fromISO(task.dueAt).minus({ hours: 1 }) });
    reminderOptions.push({ label: "Morning of", at: DateTime.fromISO(task.dueAt).setZone(timezone).set({ hour: 8, minute: 0 }) });
  }
  reminderOptions.push({ label: "Tonight 8pm", at: DateTime.now().setZone(timezone).set({ hour: 20, minute: 0, second: 0 }) });
  reminderOptions.push({ label: "Tomorrow 8am", at: DateTime.now().setZone(timezone).plus({ days: 1 }).set({ hour: 8, minute: 0, second: 0 }) });
  const upcomingReminders = reminderOptions.filter((o) => o.at > DateTime.now());

  return (
    <>
      <div className="shrink-0 border-b border-border px-5 pb-4 pt-5 sm:px-6">
        <div className="flex items-start gap-3 pr-8">
          <button
            onClick={() => save({ completed: !task.completed })}
            aria-label={task.completed ? "Mark not done" : "Mark done"}
            className={cn("mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors", task.completed ? "border-success bg-success text-white" : "border-border-strong hover:border-accent")}
          >
            {task.completed && <Check className="size-3.5" strokeWidth={3} />}
          </button>
          <DialogTitle asChild>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value.trim()) queue({ title: e.target.value.trim() });
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.currentTarget.blur(), flush())}
              aria-label="Task name"
              className={cn("w-full bg-transparent text-[22px] font-semibold tracking-tight outline-none", task.completed && "text-foreground-subtle line-through")}
            />
          </DialogTitle>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 pl-9">
          {course && (
            <span className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold">
              <span className="size-2 rounded-full" style={{ background: course.color }} /> {course.courseCode ?? course.name}
            </span>
          )}
          {task.repeat && <Chip icon={Repeat}>{REPEAT_LABEL[task.repeat]}</Chip>}
          {task.reminderAt && <Chip icon={Bell}>{DateTime.fromISO(task.reminderAt).setZone(timezone).toFormat("ccc h:mm a")}</Chip>}
          {steps.length > 0 && <Chip icon={ListChecks}>{doneSteps}/{steps.length} steps</Chip>}
          {(task.estimateMinutes || focused > 0) && <Chip icon={Timer}>{focused > 0 ? `${formatMinutes(focused)} focused` : ""}{task.estimateMinutes ? `${focused > 0 ? " of " : ""}${formatMinutes(task.estimateMinutes)}` : ""}</Chip>}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field icon={CalendarClock} label="Due">
            <input type="datetime-local" value={toLocalInput(task.dueAt, timezone)} onChange={(e) => save({ dueAt: fromLocalInput(e.target.value, timezone) })} className="glass-field h-10 w-full rounded-[12px] px-3 text-[13px] outline-none" />
          </Field>
          <Field icon={Flag} label="Priority">
            <div className="flex gap-1">
              {(["none", "low", "medium", "high"] as const).map((p) => {
                const on = (task.priority ?? "none") === p;
                return (
                  <button
                    key={p}
                    onClick={() => save({ priority: p === "none" ? null : p })}
                    className={cn("h-10 flex-1 rounded-[12px] text-[12.5px] font-semibold transition-colors", on ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
                    style={on && p !== "none" ? { background: PRIORITY_META[p].color, color: "white" } : undefined}
                  >
                    {p === "none" ? "None" : PRIORITY_META[p].label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field icon={BookOpen} label="Class">
            <select value={task.courseId ?? ""} onChange={(e) => save({ courseId: e.target.value || null })} className="glass-field h-10 w-full rounded-[12px] px-3 text-[13px] outline-none">
              <option value="">No class</option>
              {courses.filter((c) => c.isActive && !c.archived).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode ?? c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field icon={ListChecks} label="List">
            <select value={task.listId ?? ""} onChange={(e) => save({ listId: e.target.value || null })} className="glass-field h-10 w-full rounded-[12px] px-3 text-[13px] outline-none">
              <option value="">No list</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field icon={Repeat} label="Repeat">
            <select value={task.repeat ?? ""} onChange={(e) => save({ repeat: (e.target.value || null) as RepeatRule | null })} className="glass-field h-10 w-full rounded-[12px] px-3 text-[13px] outline-none">
              <option value="">Doesn&apos;t repeat</option>
              {(Object.keys(REPEAT_LABEL) as RepeatRule[]).map((r) => (
                <option key={r} value={r}>
                  {REPEAT_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field icon={Target} label="Time it takes">
            <select value={task.estimateMinutes ?? ""} onChange={(e) => save({ estimateMinutes: e.target.value ? Number(e.target.value) : null })} className="glass-field h-10 w-full rounded-[12px] px-3 text-[13px] outline-none">
              <option value="">No estimate</option>
              {[10, 15, 20, 30, 45, 60, 90, 120, 180, 240].map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {task.repeat && <p className="mt-2 text-[12px] text-foreground-subtle">When you finish it, the next one appears on its next date.</p>}

        <Section icon={Bell} title="Reminder">
          <div className="flex flex-wrap items-center gap-2">
            <input type="datetime-local" value={toLocalInput(task.reminderAt, timezone)} onChange={(e) => save({ reminderAt: fromLocalInput(e.target.value, timezone) })} className="glass-field h-9 rounded-[12px] px-3 text-[13px] outline-none" />
            {upcomingReminders.map((o) => (
              <button key={o.label} onClick={() => save({ reminderAt: o.at.toUTC().toISO() })} className="h-9 rounded-full bg-overlay-hover px-3 text-[12.5px] font-semibold text-foreground-muted hover:text-foreground">
                {o.label}
              </button>
            ))}
            {task.reminderAt && (
              <button onClick={() => save({ reminderAt: null })} className="h-9 rounded-full px-2 text-[12.5px] font-semibold text-foreground-subtle hover:text-danger">
                Clear
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11.5px] text-foreground-subtle">Sent as a notification on this device (turn notifications on in Settings).</p>
        </Section>

        <Section icon={ListChecks} title={`Steps${steps.length ? ` · ${doneSteps}/${steps.length}` : ""}`}>
          {steps.length > 0 && (
            <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-overlay-hover">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(doneSteps / steps.length) * 100}%` }} />
            </div>
          )}
          <ul className="flex flex-col">
            {steps.map((s) => (
              <li key={s.id} className="group flex items-center gap-2.5 rounded-[10px] py-1.5 pr-1 hover:bg-overlay-hover">
                <button
                  onClick={() => setSteps(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                  aria-label={s.done ? "Mark step not done" : "Mark step done"}
                  className={cn("ml-1 flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border-2 transition-colors", s.done ? "border-accent bg-accent text-accent-foreground" : "border-border-strong hover:border-accent")}
                >
                  {s.done && <Check className="size-3" strokeWidth={3} />}
                </button>
                <input
                  defaultValue={s.title}
                  onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== s.title && setSteps(steps.map((x) => (x.id === s.id ? { ...x, title: e.target.value.trim() } : x)))}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className={cn("min-w-0 flex-1 bg-transparent text-[14px] outline-none", s.done && "text-foreground-subtle line-through")}
                />
                <button onClick={() => setSteps(steps.filter((x) => x.id !== s.id))} aria-label="Remove step" className="rounded-full p-1 text-foreground-subtle opacity-0 hover:text-danger group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex items-center gap-2">
            <Plus className="ml-1 size-4 text-foreground-subtle" />
            <input value={newStep} onChange={(e) => setNewStep(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addStep()} placeholder="Add a step" className="h-9 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle" />
          </div>
        </Section>

        <Section icon={Timer} title="Focus">
          <div className="flex flex-wrap items-center gap-3">
            {elapsed === null ? (
              <button onClick={() => void startFocus(task.id)} className="glass-tint flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold text-accent-foreground">
                <Play className="size-4" /> Start focus timer
              </button>
            ) : (
              <button
                onClick={async () => {
                  const m = await stopFocus();
                  await save({ addFocusMinutes: undefined }); // refetch the logged total
                  toast.success(m ? `Logged ${formatMinutes(m)} on this task` : "Timer stopped");
                }}
                className="flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-[13.5px] font-semibold tabular-nums text-background"
              >
                <Pause className="size-4" /> {formatClock(elapsed)} · Stop
              </button>
            )}
            <span className="text-[12.5px] text-foreground-muted">
              {focused > 0 ? `${formatMinutes(focused)} focused so far` : "No time logged yet"}
              {task.estimateMinutes ? ` · estimate ${formatMinutes(task.estimateMinutes)}` : ""}
            </span>
          </div>
          {task.estimateMinutes ? (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-overlay-hover">
              <div className={cn("h-full rounded-full transition-[width] duration-500", focused > task.estimateMinutes ? "bg-warning" : "bg-success")} style={{ width: `${Math.min(100, (focused / task.estimateMinutes) * 100)}%` }} />
            </div>
          ) : null}
        </Section>

        <Section icon={BookOpen} title="Notes">
          <textarea
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              queue({ description: e.target.value.trim() ? e.target.value : null });
            }}
            rows={4}
            placeholder="Details, links, what to bring…"
            className="glass-field w-full resize-y rounded-[12px] px-3 py-2 text-[14px] leading-relaxed outline-none"
          />
        </Section>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-border px-5 py-3 sm:px-6">
        <button onClick={() => save({ starred: !task.starred })} className={cn("flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold", task.starred ? "bg-warning/15 text-warning" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
          <Star className={cn("size-4", task.starred && "fill-current")} /> {task.starred ? "Starred" : "Star"}
        </button>
        <button onClick={duplicate} className="h-9 rounded-full bg-overlay-hover px-3 text-[13px] font-semibold text-foreground-muted hover:text-foreground">
          Duplicate
        </button>
        <button onClick={remove} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground-subtle hover:bg-danger/10 hover:text-danger">
          <Trash2 className="size-4" /> Delete
        </button>
        <button
          onClick={() => {
            flush();
            void save({ completed: !task.completed });
            if (!task.completed) close();
          }}
          className="glass-tint ml-auto flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground"
        >
          <Check className="size-4" /> {task.completed ? "Mark not done" : "Mark done"}
        </button>
      </div>
    </>
  );
}

function Chip({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold text-foreground-muted">
      <Icon className="size-3.5" /> {children}
    </span>
  );
}

function Field({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground-muted">
        <Icon className="size-3.5" /> {label}
      </span>
      {children}
    </label>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
        <Icon className="size-4 text-foreground-subtle" /> {title}
      </h3>
      {children}
    </section>
  );
}
