"use client";
import { ScanPicker } from "@/components/scan/scan-picker";
import { afterDialogExitMs, CALM_EASE, MOTION } from "@/lib/motion";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { signal } from "@/lib/ui-bus";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { usePathname } from "next/navigation";
import { Layers, Clock, Paperclip, CalendarClock, Flag, X, Loader2, AlignLeft, CornerDownLeft, Sun, Sunrise, CalendarRange, CalendarDays, Circle, ListChecks, Link2, BookOpen, Bell, Repeat, Check, Plus } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LinksEditor } from "@/components/task/task-links";
import { openTask } from "@/lib/open-item";
import { friendlyCourseName } from "@/lib/course-name";
import { reminderOptions, type ReminderKey } from "@/lib/task-reminders";
import { REPEAT_LABEL, type Repeat as RepeatRule } from "@/lib/task-repeat";
import type { TaskLink } from "@/lib/task-links";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { PRIORITY_META } from "@/components/status-badge";
import { useCourses, useTasks } from "@/lib/hooks";
import { parseTask, describeDue, matchCourse, type Priority } from "@/lib/parse-task";
import { ScanIcon } from "@/components/scan/scan-icon";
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

type Section = "notes" | "steps" | "links";
type DraftStep = { id: string; title: string };
const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * Quick add, rebuilt: type it the way you'd say it — "essay due friday
 * 5pm high priority" — and the date and priority lift out of the title
 * into chips as you type (instantly, no AI). Or tap a date and a
 * priority. Return adds it.
 *
 * Everything else is one tap away in the bar at the bottom, and only
 * opens when you ask for it: notes, steps, links, a class (picked for
 * you on a class page), a reminder and repeat. So a quick task stays one
 * line, and a big one can be fully planned before it's added.
 */
export function QuickAddDialog({ open, onOpenChange }: Props) {
  const { mutate } = useTasks();
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [open_, setOpen_] = useState<Record<Section, boolean>>({ notes: false, steps: false, links: false });
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [stepDraft, setStepDraft] = useState("");
  const [links, setLinks] = useState<TaskLink[]>([]);
  const [courseOverride, setCourseOverride] = useState<Override<string>>(undefined);
  const [reminderKey, setReminderKey] = useState<ReminderKey | null>(null);
  const [repeat, setRepeat] = useState<RepeatRule | null>(null);
  const { courses } = useCourses();
  const pathname = usePathname();
  const [dueOverride, setDueOverride] = useState<Override<DateTime>>(undefined);
  const [priorityOverride, setPriorityOverride] = useState<Override<Priority>>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [keepOpen, setKeepOpen] = useState(() => { try { return localStorage.getItem(KEEP_KEY) === "1"; } catch { return false; } });
  const [scanList, setScanList] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const added = useRef(false);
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
  // A sheet swiped away keeps what was typed: it's back next time.
  useEffect(() => {
    if (!open) return;
    added.current = false;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as { text?: string; notes?: string; at?: number } | null;
      if (d?.text && Date.now() - (d.at ?? 0) < 7 * 86_400_000) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restores the saved draft once on open
        setText((cur) => cur || d.text!);
        setNotes((cur) => cur || d.notes || "");
      }
    } catch {}
  }, [open]);

  const parsed = useMemo(() => parseTask(text), [text]);
  const due = dueOverride === undefined ? parsed.due : dueOverride;
  const priority = priorityOverride === undefined ? parsed.priority : priorityOverride;
  const title = (parsed.title || text).trim();
  const presets = presetDates(now);
  const activePreset = due ? presets.find((p) => p.at.toMillis() === due.toMillis())?.key : null;

  // On a class page, a new task belongs to that class unless you say not.
  const activeCourses = courses.filter((c) => c.isActive && !c.archived);
  const pageCourse = /^\/courses\/([^/?#]+)/.exec(pathname ?? "")?.[1];
  // Or the class the text names ("bio lab friday").
  const named = useMemo(() => matchCourse(text, activeCourses), [text, activeCourses]);
  const courseId = courseOverride === undefined ? (activeCourses.some((c) => c.id === pageCourse) ? pageCourse! : named?.id ?? null) : courseOverride;
  const course = courseId ? courses.find((c) => c.id === courseId) : undefined;
  // A reminder is kept as "1 day before" etc, so it follows the date you pick.
  const reminders = reminderOptions(due, DateTime.now());
  const reminder = reminderKey ? reminders.find((r) => r.key === reminderKey) : undefined;
  const realSteps = steps.filter((x) => x.title.trim());
  const toggleSection = (k: Section) => setOpen_((cur) => ({ ...cur, [k]: !cur[k] }));

  function reset() {
    setText("");
    setNotes("");
    setOpen_({ notes: false, steps: false, links: false });
    setSteps([]);
    setStepDraft("");
    setLinks([]);
    setCourseOverride(undefined);
    setReminderKey(null);
    setRepeat(null);
    setDueOverride(undefined);
    setPriorityOverride(undefined);
    setEstimate(null);
    setScanList(false);
  }

  const saveDraft = () => storeDraft(added.current, text, notes);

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
          courseId: courseId ?? null,
          subtasks: [...realSteps, ...(stepDraft.trim() ? [{ id: newId(), title: stepDraft }] : [])].map((x) => ({ id: x.id, title: x.title.trim(), done: false })),
          links,
          reminderAt: reminder ? reminder.at.set({ second: 0, millisecond: 0 }).toUTC().toISO() : null,
          repeat,
          estimateMinutes: estimate,
        }),
      });
      if (!res.ok) throw new Error();
      const made = await res.json().catch(() => null);
      if (made?.task?.id) signal({ name: "task-created", id: made.task.id });
      void mutate();
      const id = made?.task?.id as string | undefined;
      toast.success(due ? `Added, ${describeDue(due).toLowerCase()}` : "Task added", id ? { action: { label: "Open", onClick: () => openTask(id) } } : undefined);
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      if (keepOpen) {
        // Add several in a row: the sheet stays, the class stays, the rest clears.
        setText("");
        setNotes("");
        setSteps([]);
        setStepDraft("");
        setLinks([]);
        setEstimate(null);
        setDueOverride(undefined);
        setPriorityOverride(undefined);
        inputRef.current?.focus();
      } else {
        added.current = true;
        onOpenChange(false);
        resetAfterClose();
      }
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
        if (!v) {
          saveDraft();
          resetAfterClose();
        }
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
                ref={inputRef}
                autoFocus
                enterKeyHint={keepOpen ? "next" : "done"}
                autoCapitalize="sentences"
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
                {course && (
                  <Chip key="course" onClear={() => setCourseOverride(null)} icon={<span className="size-2 rounded-full" style={{ background: course.color }} />} tone={course.color}>
                    {friendlyCourseName(course.courseCode, course.name)}
                  </Chip>
                )}
                {estimate && (
                  <Chip key="estimate" onClear={() => setEstimate(null)} icon={<Clock className="size-3.5" />} tone="var(--foreground-muted)">
                    {estimateLabel(estimate)}
                  </Chip>
                )}
                {reminder && (
                  <Chip key="reminder" onClear={() => setReminderKey(null)} icon={<Bell className="size-3.5" />} tone="var(--foreground-muted)">
                    {reminder.label}
                  </Chip>
                )}
                {repeat && (
                  <Chip key="repeat" onClear={() => setRepeat(null)} icon={<Repeat className="size-3.5" />} tone="var(--foreground-muted)">
                    {REPEAT_LABEL[repeat]}
                  </Chip>
                )}
                {!due && !priority && !course && !reminder && !repeat && !text && (
                  <motion.span key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] text-foreground-subtle">
                    Try &ldquo;essay due friday 5pm high priority&rdquo;
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <DetailSection open={open_.notes}>
              <textarea
                autoFocus
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
                }}
                placeholder="Notes, instructions, what to bring"
                rows={2}
                aria-label="Notes"
                className="field-sizing-content mt-2 max-h-40 min-h-12 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
              />
            </DetailSection>

            <DetailSection open={open_.steps} label="Steps">
              <ul className="flex flex-col">
                {steps.map((x) => (
                  <li key={x.id} className="group flex items-center gap-2.5 rounded-[10px] px-1.5">
                    <span className="size-[18px] shrink-0 rounded-full border-2 border-border-strong" aria-hidden />
                    <input
                      value={x.title}
                      onChange={(e) => setSteps((cur) => cur.map((y) => (y.id === x.id ? { ...y, title: e.target.value } : y)))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault();
                        if (e.key === "Backspace" && !e.currentTarget.value) {
                          e.preventDefault();
                          setSteps((cur) => cur.filter((y) => y.id !== x.id));
                        }
                      }}
                      aria-label="Step"
                      className="h-9 min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none"
                    />
                    <button type="button" onClick={() => setSteps((cur) => cur.filter((y) => y.id !== x.id))} aria-label="Remove step" className="flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-subtle opacity-0 transition-opacity hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2.5 px-1.5">
                <Plus className="size-4 shrink-0 text-foreground-subtle" />
                <input
                  autoFocus
                  value={stepDraft}
                  onChange={(e) => setStepDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (e.metaKey || e.ctrlKey) return void submit();
                    const t = stepDraft.trim();
                    if (!t || steps.length >= 50) return;
                    setSteps((cur) => [...cur, { id: newId(), title: t }]);
                    setStepDraft("");
                  }}
                  placeholder={steps.length ? "Add another step" : "Break it into steps, Return after each"}
                  aria-label="Add a step"
                  className="h-9 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle"
                />
              </div>
            </DetailSection>

            <DetailSection open={open_.links} label="Links">
              <LinksEditor links={links} onChange={setLinks} autoFocus compact />
            </DetailSection>
          </div>

          {/* When + how important, one tap each. */}
          <div className="flex flex-col gap-3 border-t border-border bg-overlay-hover/40 px-5 py-4 max-sm:hidden sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDueOverride(activePreset === p.key ? null : p.at)}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-[background-color,color,transform,scale] duration-200 active:scale-95 max-sm:h-10 max-sm:px-3.5",
                    activePreset === p.key ? "glass-tint text-accent-foreground" : "glass-control text-foreground-muted hover:text-foreground"
                  )}
                >
                  <p.icon className="size-3.5" />
                  {p.label}
                </button>
              ))}
              <label
                className={cn(
                  "glass-control flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors max-sm:h-10 max-sm:px-3.5",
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

          {/* Phones: one row of quick settings right above the keyboard. */}
          <div className="quick-accessory flex items-center gap-1.5 border-t border-border px-2 py-2 sm:hidden" role="toolbar" aria-label="Task details">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
              <AccessoryButton label={due ? describeDue(due) : "Due"} on={!!due} onClick={() => { pickerRef.current?.showPicker?.(); pickerRef.current?.focus(); }}><CalendarClock className="size-[17px]" /></AccessoryButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <AccessoryButton label={course ? friendlyCourseName(course.courseCode, course.name) : "Class"} on={!!course}>{course ? <span className="size-2.5 rounded-full" style={{ background: course.color }} /> : <BookOpen className="size-[17px]" />}</AccessoryButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-[320px] overflow-y-auto">
                  <DropdownMenuItem onSelect={() => setCourseOverride(null)}>No class{!course && <Check className="ml-auto size-3.5" />}</DropdownMenuItem>
                  {activeCourses.map((c) => (
                    <DropdownMenuItem key={c.id} onSelect={() => setCourseOverride(c.id)}>
                      <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate">{friendlyCourseName(c.courseCode, c.name)}</span>
                      {c.id === courseId && <Check className="ml-auto size-3.5" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <AccessoryButton label={priority ? priority[0].toUpperCase() + priority.slice(1) : "Priority"} on={!!priority} tone={priority ? PRIORITY_META[priority].color : undefined} onClick={() => setPriorityOverride(nextPriority(priority))}><Flag className="size-[17px]" /></AccessoryButton>
              <AccessoryButton label={estimate ? estimateLabel(estimate) : "Time"} on={!!estimate} onClick={() => setEstimate(nextEstimate(estimate))}><Clock className="size-[17px]" /></AccessoryButton>
              <AccessoryButton label="Attach" on={open_.links || links.length > 0} onClick={() => toggleSection("links")}><Paperclip className="size-[17px]" /></AccessoryButton>
              <AccessoryButton label="Scan" on={scanList} onClick={() => setScanList((v) => !v)}><ScanIcon className="size-[17px]" /></AccessoryButton>
              <AccessoryButton label="Keep open" on={keepOpen} onClick={() => { const v = !keepOpen; setKeepOpen(v); try { localStorage.setItem(KEEP_KEY, v ? "1" : "0"); } catch {} }}><Layers className="size-[17px]" /></AccessoryButton>
            </div>
            <button type="submit" disabled={!title || submitting} aria-label="Add task" className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-[scale,opacity] active:scale-90", title ? "glass-tint text-accent-foreground" : "glass-control text-foreground-subtle")}>
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-5" strokeWidth={2.4} />}
            </button>
          </div>

          <footer className="flex items-center gap-2 border-t border-border px-5 py-3 max-sm:hidden sm:px-6">
            <div className="-ml-2 flex items-center gap-0.5" role="toolbar" aria-label="Add details">
              <ToolButton label="Notes" on={open_.notes} set={!!notes.trim()} onClick={() => toggleSection("notes")}>
                <AlignLeft className="size-[18px]" />
              </ToolButton>
              <ToolButton label="Steps" on={open_.steps} set={realSteps.length > 0} count={realSteps.length} onClick={() => toggleSection("steps")}>
                <ListChecks className="size-[18px]" />
              </ToolButton>
              <ToolButton label="Links" on={open_.links} set={links.length > 0} count={links.length} onClick={() => toggleSection("links")}>
                <Link2 className="size-[18px]" />
              </ToolButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <ToolButton label="Class" set={!!course}>
                    <BookOpen className="size-[18px]" />
                  </ToolButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-[320px] overflow-y-auto">
                  <DropdownMenuItem onSelect={() => setCourseOverride(null)}>
                    No class
                    {!course && <Check className="ml-auto size-3.5" />}
                  </DropdownMenuItem>
                  {activeCourses.length > 0 && <DropdownMenuSeparator />}
                  {activeCourses.map((c) => (
                    <DropdownMenuItem key={c.id} onSelect={() => setCourseOverride(c.id)}>
                      <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate">{friendlyCourseName(c.courseCode, c.name)}</span>
                      {c.id === courseId && <Check className="ml-auto size-3.5" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <ToolButton label="Reminder" set={!!reminder}>
                    <Bell className="size-[18px]" />
                  </ToolButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[180px]">
                  {reminders.map((r) => (
                    <DropdownMenuItem key={r.key} onSelect={() => setReminderKey(r.key)}>
                      {r.label}
                      {r.key === reminder?.key && <Check className="ml-auto size-3.5" />}
                    </DropdownMenuItem>
                  ))}
                  {reminder && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setReminderKey(null)}>No reminder</DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <ToolButton label="Repeat" set={!!repeat}>
                    <Repeat className="size-[18px]" />
                  </ToolButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[180px]">
                  {(Object.keys(REPEAT_LABEL) as RepeatRule[]).map((r) => (
                    <DropdownMenuItem key={r} onSelect={() => setRepeat(r)}>
                      {REPEAT_LABEL[r]}
                      {r === repeat && <Check className="ml-auto size-3.5" />}
                    </DropdownMenuItem>
                  ))}
                  {repeat && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setRepeat(null)}>Doesn&apos;t repeat</DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <span className="flex-1" />
            <span className="hidden items-center gap-1 text-[12px] text-foreground-subtle md:flex">
              <CornerDownLeft className="size-3.5" /> to add
            </span>
            <button
              type="submit"
              disabled={!title || submitting}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold max-sm:h-11 transition-[filter,transform,scale,opacity] duration-200 active:scale-[0.97] sm:px-5",
                title ? "glass-tint text-accent-foreground hover:brightness-105" : "glass-control text-foreground-subtle"
              )}
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Add task
            </button>
          </footer>
        </form>
        <div className={cn(!scanList && "max-sm:hidden")}>
          <ScanPicker onPick={() => { onOpenChange(false); resetAfterClose(); }} />
        </div>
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

/** One of the optional parts of a task (notes, steps, links), opened from
 * the bar at the bottom. It folds open under the title. */
function DetailSection({ open, label, children }: { open: boolean; label?: string; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: EASE }}
          className="ml-[34px] overflow-hidden"
        >
          {label && <p className="mb-0.5 mt-3 text-[12px] font-semibold text-foreground-subtle">{label}</p>}
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A button in the details bar: accent when its part is open or filled in,
 * with a count for steps and links. Forwards props so it can be a menu trigger. */
function ToolButton({ label, on = false, set = false, count, children, ...rest }: { label: string; on?: boolean; set?: boolean; count?: number; children: React.ReactNode } & React.ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={rest.onClick && !("aria-haspopup" in rest) ? on : undefined}
      title={label}
      {...rest}
      className={cn(
        "relative flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-[12px] max-sm:h-11 max-sm:min-w-[42px] max-sm:px-1.5 max-sm:[&>svg]:size-5 font-semibold tabular-nums transition-[background-color,color,transform,scale] duration-200 active:scale-95 data-[state=open]:bg-overlay-hover",
        on ? "bg-accent-soft text-accent" : set ? "text-accent hover:bg-overlay-hover" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
      )}
    >
      {children}
      {count ? <span>{count}</span> : null}
    </button>
  );
}

const DRAFT_KEY = "docket.newTaskDraft";
/** Keeps what was typed when the sheet closes without adding it. */
function storeDraft(wasAdded: boolean, text: string, notes: string) {
  try {
    if (!wasAdded && text.trim()) localStorage.setItem(DRAFT_KEY, JSON.stringify({ text, notes, at: Date.now() }));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {}
}
const KEEP_KEY = "docket.newTaskKeepOpen";
const ESTIMATES = [15, 30, 60, 90, 120];
const estimateLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
const nextEstimate = (m: number | null) => (m === null ? ESTIMATES[0] : ESTIMATES[ESTIMATES.indexOf(m) + 1] ?? null);
const nextPriority = (p: Priority | null): Priority | null => (p === null ? "high" : p === "high" ? "medium" : p === "medium" ? "low" : null);

/** A pill in the phone's accessory row: icon, and its value once set. */
function AccessoryButton({ label, on, tone, children, ...rest }: { label: string; on: boolean; tone?: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      aria-pressed={on}
      className={cn("flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold transition-[scale,background-color,color] active:scale-95", on ? "glass-tint text-accent-foreground" : "glass-control text-foreground-muted")}
      style={on && tone ? { background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: tone } : undefined}
    >
      {children}
      <span className={cn(!on && label.length > 6 && "max-[360px]:sr-only")}>{label}</span>
    </button>
  );
}
