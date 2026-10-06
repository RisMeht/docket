"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mutate as globalMutate } from "swr";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ExternalLink, Star, CheckCircle2, Circle, Sparkles, CalendarClock, CloudCheck, Flag, NotebookPen } from "@/components/icons";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge, PRIORITY_META } from "@/components/status-badge";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { SubmissionRequiredDialog } from "@/components/assignment/submission-required-dialog";
import { SubmitPanel, docketSubmitTypes } from "@/components/assignment/submit-panel";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { SubmissionHistory, AssignmentComments } from "@/components/assignment/submission-history";

interface Props {
  assignment: AssignmentDTO;
  timezone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => void;
  onUpdated: (id: string, patch: Partial<AssignmentDTO>) => void;
}

const PRIORITIES: { key: "low" | "medium" | "high" | null; label: string }[] = [
  { key: null, label: "None" },
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
];

export function AssignmentDetail({
  assignment,
  timezone,
  open,
  onOpenChange,
  onToggleComplete,
  onToggleStar,
  onUpdated,
}: Props) {
  const [notes, setNotes] = useState(assignment.personalNotes ?? "");
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const completeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => completeTimers.current.forEach(clearTimeout), []);
  // Reopening starts fresh (reset while rendering, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCompleting(false);
  }

  // Plays the done state inside the dialog, closes it, and only then runs
  // `commit` (the list update). The dialog is rendered by the list row, so
  // committing first would unmount it mid-animation.
  function runCompletion(commit: () => void) {
    if (completing) return;
    setCompleting(true);
    completeTimers.current.push(
      setTimeout(() => onOpenChange(false), 620),
      setTimeout(commit, 620 + 320)
    );
  }
  // The dialog body only ever renders in the browser, so reading the saved
  // size up front can't cause a hydration mismatch.
  const [textSize, setTextSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("docket-desc-size"));
      if (saved >= 13 && saved <= 20) return saved;
    } catch {}
    return 15;
  });
  function cycleSize() {
    const next = textSize < 16 ? 17 : textSize < 19 ? 19 : 15;
    setTextSize(next);
    try {
      localStorage.setItem("docket-desc-size", String(next));
    } catch {}
  }
  const descText = (assignment.description ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const readMins = Math.max(1, Math.round(descText.split(" ").filter(Boolean).length / 220));
  const isDone = assignment.status === "completed";
  const needsSubmission = needsCanvasSubmission({
    dueAt: assignment.dueAt ? new Date(assignment.dueAt) : null,
    submissionTypes: assignment.submissionTypes,
    submissionStatus: assignment.submissionStatus,
    excused: assignment.excused,
    missingFlag: assignment.missingFlag,
    completedOverride: assignment.completedOverride,
  });
  const submissionType = primarySubmissionType(assignment.submissionTypes);
  const due = assignment.dueAt ? DateTime.fromISO(assignment.dueAt).setZone(timezone) : null;
  const overdueish = assignment.status === "missing" || assignment.status === "overdue";
  const dueRelative = due && !isDone ? `${due < DateTime.now() ? "Was due" : "Due"} ${due.toRelative({ style: "long" })}` : null;
  const alreadySubmitted = Boolean(assignment.submittedAt) && !needsSubmission;
  const docketTypes = docketSubmitTypes(assignment.submissionTypes);
  const submittedAt = assignment.submittedAt ? DateTime.fromISO(assignment.submittedAt).setZone(timezone) : null;
  const submittedLate = Boolean(submittedAt && due && submittedAt > due);
  const locked = Boolean(assignment.lockAt && DateTime.fromISO(assignment.lockAt) < DateTime.now());
  const [resubmitting, setResubmitting] = useState(false);
  const canTurnIn = (needsSubmission && docketTypes.length > 0) || (alreadySubmitted && resubmitting);

  // Reset per assignment only — not on every personalNotes change, so a
  // background refresh can't overwrite what's being typed.
  const [notesFor, setNotesFor] = useState(assignment.id);
  if (notesFor !== assignment.id) {
    setNotesFor(assignment.id);
    setNotes(assignment.personalNotes ?? "");
    setAiSummary(null);
    setResubmitting(false);
  }

  // Notes save themselves: shortly after typing stops, and immediately
  // when the assignment is closed.
  const savedNotes = useRef(assignment.personalNotes ?? "");
  const pendingNotes = useRef(notes);
  useEffect(() => {
    pendingNotes.current = notes;
    if (notes === savedNotes.current) return;
    const t = setTimeout(() => void persistNotes(assignment.id, notes), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, assignment.id]);
  useEffect(() => {
    if (open) return;
    if (pendingNotes.current !== savedNotes.current) void persistNotes(assignment.id, pendingNotes.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // The periodic background sync (topbar.tsx) can be up to ~30s stale — long
  // enough to notice right after submitting on Canvas and immediately
  // checking back here. Opening the dialog on an assignment that still
  // *looks* unsubmitted is exactly the moment to double-check for real,
  // rather than trusting whatever was last synced.
  const checkedFreshnessRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      checkedFreshnessRef.current = null;
      return;
    }
    if (!needsSubmission || checkedFreshnessRef.current === assignment.id) return;
    checkedFreshnessRef.current = assignment.id;
    fetch("/api/canvas/sync-light", { method: "POST" })
      .then((res) => (res.ok ? globalMutate("/api/assignments") : undefined))
      .catch(() => {});
  }, [open, needsSubmission, assignment.id]);

  async function summarize() {
    setSummarizing(true);
    try {
      const res = await fetch("/api/ai/summarize-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId: assignment.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't summarize this");
      setAiSummary(data.summary);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't summarize this");
    } finally {
      setSummarizing(false);
    }
  }

  async function persistNotes(id: string, value: string) {
    if (value === savedNotes.current) return;
    savedNotes.current = value;
    onUpdated(id, { personalNotes: value });
    await fetch(`/api/assignments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personalNotes: value }),
      keepalive: true,
    });
  }

  async function setPriority(priority: "low" | "medium" | "high" | null) {
    onUpdated(assignment.id, { priority });
    await fetch(`/api/assignments/${assignment.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priority }),
    });
  }

  const color = assignment.course.color;

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "assignment-detail-window flex max-h-[90dvh] w-full max-w-2xl flex-col gap-0 overflow-y-auto p-0 lg:h-[86dvh] lg:max-w-[1120px] lg:overflow-hidden",
          completing && "done-closing"
        )}
        showClose={false}
      >
        {/* Header: class, title, the one primary action. Everything else
            (dates, points, priority) lives in the details panel. */}
        <header className="relative shrink-0 overflow-hidden border-b border-border px-6 pb-5 pt-5 sm:px-8">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 9%, transparent), transparent 85%)` }}
          />
          <div className={cn("done-bar absolute inset-x-0 top-0 h-1 bg-[#22c55e]", completing && "is-on")} />

          <div className="relative flex items-center justify-between gap-3">
            <span
              className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[12.5px] font-semibold"
              style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, color: `color-mix(in srgb, ${color} 72%, var(--foreground))` }}
            >
              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: color }}>
                {(assignment.course.courseCode ?? assignment.course.name).replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/)[0]?.slice(0, 6) || "•"}
              </span>
              <span className="truncate">{assignment.course.name}</span>
            </span>
            <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">
              <IconButton
                label={assignment.starred ? "Unstar" : "Star"}
                onClick={() => onToggleStar(assignment.id, !assignment.starred)}
                className={assignment.starred ? "text-warning" : undefined}
              >
                <Star className={cn("size-[17px] transition-transform duration-300", assignment.starred && "scale-110 fill-warning")} />
              </IconButton>
              {assignment.htmlUrl && (
                <IconButton label="Open in Canvas" href={assignment.htmlUrl}>
                  <ExternalLink className="size-[17px]" />
                </IconButton>
              )}
              <DialogPrimitiveClose />
            </div>
          </div>

          <DialogTitle className="relative mt-3.5 max-w-[40ch] text-balance text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[32px]">
            {assignment.name}
          </DialogTitle>

          <div className="relative mt-5 flex flex-wrap items-center gap-x-3 gap-y-2.5">
            <button
              onClick={() => {
                if (completing) return;
                if (isDone) {
                  // Close first, save after the window has faded (the row may
                  // leave the list, e.g. the Done tab).
                  onOpenChange(false);
                  completeTimers.current.push(setTimeout(() => onToggleComplete(assignment.id, false), 320));
                } else if (needsSubmission) {
                  setConfirmOpen(true);
                } else {
                  runCompletion(() => onToggleComplete(assignment.id, true));
                }
              }}
              className={cn(
                "relative isolate flex h-10 items-center gap-2 overflow-hidden rounded-full px-4.5 text-[14px] font-semibold transition-[color,box-shadow,transform] duration-300 active:scale-[0.97]",
                isDone && !completing ? "glass-control text-success" : "glass-tint text-accent-foreground hover:brightness-105",
                completing && "text-white shadow-[0_8px_24px_rgba(34,197,94,0.35)]"
              )}
            >
              <span aria-hidden className={cn("done-fill absolute inset-0 -z-10 rounded-full bg-[#22c55e]", completing && "is-on")} />
              {completing ? (
                <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                  <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" className="done-ring" />
                  <path d="M4.8 8.2 L7 10.3 L11.2 5.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="done-tick" />
                </svg>
              ) : isDone ? (
                <CheckCircle2 className="size-4" />
              ) : (
                <Circle className="size-4" />
              )}
              <span className="relative grid overflow-hidden">
                <span className={cn("done-label col-start-1 row-start-1", completing && "is-out")}>{isDone ? "Completed" : "Mark done"}</span>
                <span className={cn("done-label col-start-1 row-start-1", completing ? "is-in" : "is-hidden")}>Done</span>
              </span>
            </button>
            {/* Properties as quiet chips, like a Superlist/Linear task. */}
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={assignment.status} className="h-7 rounded-full bg-overlay-hover px-2.5 text-[12.5px]" />
              {dueRelative && (
                <PropChip tone={overdueish ? "var(--danger)" : undefined}>
                  <CalendarClock className="size-3.5" />
                  {dueRelative}
                </PropChip>
              )}
              {assignment.pointsPossible != null && (
                <PropChip>
                  <span className="tabular-nums">{assignment.score != null ? `${assignment.score} / ${assignment.pointsPossible}` : assignment.pointsPossible}</span> pts
                </PropChip>
              )}
              {submissionType && (
                <PropChip>
                  <submissionType.icon className="size-3.5" />
                  {submissionType.label}
                </PropChip>
              )}
            </div>
          </div>
        </header>

        {/* Body: reading on the left; details and turning it in on the right
            (stacked below on phones, where the whole sheet scrolls). */}
        <div className="flex flex-col lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 px-6 py-6 sm:px-8 lg:overflow-y-auto lg:overscroll-contain">
            <section>
              <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
                <SectionLabel>
                  Instructions
                  {assignment.description && <span className="ml-2 font-normal normal-case tracking-normal text-foreground-subtle">· {readMins} min read</span>}
                </SectionLabel>
                {assignment.description && (
                  <div className="flex items-center gap-1">
                    {/* One tap cycles the reading size: regular → large → larger. */}
                    <button
                      type="button"
                      aria-label="Text size"
                      title="Text size"
                      onClick={cycleSize}
                      className="flex h-8 items-center gap-px rounded-full px-2.5 font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                    >
                      <span className="text-[11px]">A</span>
                      <span className="text-[15px]">A</span>
                    </button>
                    <button
                      type="button"
                      onClick={summarize}
                      disabled={summarizing}
                      className="flex h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[12.5px] font-semibold text-accent transition-[filter] hover:brightness-95 disabled:opacity-60"
                    >
                      <Sparkles className="size-3.5" />
                      {aiSummary ? "Summarize again" : "Summarize"}
                    </button>
                  </div>
                )}
              </div>

              <AiSummary loading={summarizing} text={aiSummary} onDismiss={() => setAiSummary(null)} />

              {assignment.description ? (
                <div
                  className="canvas-content max-w-[68ch] leading-[1.75] text-foreground"
                  style={{ fontSize: textSize }}
                  dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(assignment.description) }}
                />
              ) : (
                <p className="rounded-[var(--radius-md)] bg-overlay-hover px-4 py-5 text-[13.5px] text-foreground-muted">
                  Your teacher didn&apos;t add instructions for this one.
                  {assignment.htmlUrl && (
                    <>
                      {" "}
                      <a href={assignment.htmlUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">
                        Check it in Canvas
                      </a>
                    </>
                  )}
                </p>
              )}
            </section>

            <section className="mt-9">
              <SectionLabel>Private note</SectionLabel>
              <label className="glass-field mt-3 flex items-start gap-3 rounded-[14px] px-3.5 py-3">
                <NotebookPen className="mt-[3px] size-4 shrink-0 text-foreground-subtle" />
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => void persistNotes(assignment.id, notes)}
                  placeholder="Only you can see this…"
                  rows={1}
                  className="field-sizing-content min-h-6 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
                />
              </label>
            </section>

            <AssignmentComments assignmentId={assignment.id} timezone={timezone} />
          </div>

          <aside className="flex flex-col gap-5 border-t border-border bg-overlay-hover/40 px-6 py-6 sm:px-8 lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-t-0 lg:px-6">
            {/* Details, read like a properties panel: label left, value right. */}
            <section>
              {/* When it's due, as a calendar tile, plus the score once graded. */}
              <div className="flex items-stretch gap-3">
                {due ? (
                  <div className="flex flex-1 items-center gap-3.5 rounded-[18px] bg-[var(--surface)]/70 p-3 shadow-[inset_0_0_0_1px_var(--border)]">
                    <div className="flex w-[52px] shrink-0 flex-col overflow-hidden rounded-[12px] bg-[var(--surface)] text-center shadow-[0_6px_16px_-10px_rgba(0,0,0,0.35),inset_0_0_0_1px_var(--border)]">
                      <span className="py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white" style={{ background: overdueish ? "var(--danger)" : color }}>
                        {due.toFormat("LLL")}
                      </span>
                      <span className="py-1 text-[22px] font-semibold leading-none tracking-[-0.03em] text-foreground">{due.toFormat("d")}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-foreground">{due.toFormat("cccc")}</p>
                      <p className="text-[12.5px] text-foreground-muted">{due.toFormat("h:mm a")}</p>
                      {dueRelative && <p className={cn("mt-0.5 text-[12px] font-medium", overdueish ? "text-danger" : "text-foreground-subtle")}>{dueRelative}</p>}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 items-center rounded-[18px] bg-[var(--surface)]/70 p-3 text-[13px] text-foreground-muted shadow-[inset_0_0_0_1px_var(--border)]">No due date</div>
                )}
                {assignment.score != null && assignment.pointsPossible ? (
                  <ScoreRing value={assignment.score / assignment.pointsPossible} color={color} label={assignment.grade ?? `${Math.round((assignment.score / assignment.pointsPossible) * 100)}%`} />
                ) : null}
              </div>
              <div className="mt-3 flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[13.5px]">
                <span className="shrink-0 text-foreground-subtle">Priority</span>
                <SlidingSegment
                  className="min-w-0"
                  size="sm"
                  value={assignment.priority ?? "none"}
                  onChange={(v) => setPriority(v === "none" ? null : (v as "low" | "medium" | "high"))}
                  options={PRIORITIES.map((p) => ({
                    value: p.key ?? "none",
                    color: p.key ? PRIORITY_META[p.key].color : undefined,
                    label: (
                      <>
                        {p.key ? <Flag className="size-3" style={{ fill: "currentColor" }} /> : null}
                        {p.key ? p.label : "None"}
                      </>
                    ),
                  }))}
                />
              </div>
            </section>

            {canTurnIn ? (
              <div className="turn-in-card glass-control flex shrink-0 flex-col rounded-[var(--radius-xl)] p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-foreground">{alreadySubmitted ? "Submit again" : "Turn it in"}</h3>
                    <p className="mt-0.5 text-[12.5px] text-foreground-subtle">Goes straight to Canvas · drafts save as you go</p>
                  </div>
                  {alreadySubmitted && (
                    <button onClick={() => setResubmitting(false)} className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
                      Cancel
                    </button>
                  )}
                </div>
                <SubmitPanel
                  assignment={assignment}
                  onSubmitted={() => {
                    const refresh = () => globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments"));
                    if (alreadySubmitted) {
                      void refresh();
                      completeTimers.current.push(setTimeout(() => setResubmitting(false), 900));
                    } else {
                      runCompletion(refresh);
                    }
                  }}
                />
              </div>
            ) : alreadySubmitted ? (
              <div className="glass-control flex shrink-0 items-center gap-3.5 rounded-[var(--radius-xl)] p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                  <CloudCheck className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold tracking-tight text-foreground">Turned in</p>
                  <p className="text-[12.5px] text-foreground-muted">
                    {submittedAt ? `Submitted ${submittedAt.toRelative()}` : "Canvas has your submission"}
                    {submittedLate && <span className="font-medium text-warning"> · late</span>}
                  </p>
                </div>
                {docketTypes.length > 0 && !locked && (
                  <button
                    onClick={() => setResubmitting(true)}
                    className="shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                  >
                    Submit again
                  </button>
                )}
              </div>
            ) : needsSubmission ? (
              // Quizzes, discussions, recordings… still happen on Canvas —
              // say so plainly and make it one tap away.
              <div className="glass-control flex shrink-0 flex-col gap-3 rounded-[var(--radius-xl)] p-5">
                <div className="flex items-start gap-3">
                  {submissionType && (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <submissionType.icon className="size-[18px]" />
                    </span>
                  )}
                  <div>
                    <p className="text-[15px] font-semibold tracking-tight text-foreground">Turn it in on Canvas</p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-foreground-muted">
                      {submissionType ? `${submissionType.label}s happen on Canvas. ` : ""}It&apos;ll show as done here once you finish.
                    </p>
                  </div>
                </div>
                {assignment.htmlUrl && (
                  <a
                    href={assignment.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-tint flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
                  >
                    Open in Canvas <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            ) : (
              <p className="rounded-[var(--radius-lg)] bg-overlay-hover px-4 py-3 text-[12.5px] leading-snug text-foreground-muted">
                Nothing to hand in on Canvas for this one. Check it off when it&apos;s done.
              </p>
            )}
            {alreadySubmitted && !resubmitting && <SubmissionHistory assignmentId={assignment.id} timezone={timezone} />}
          </aside>
        </div>
      </DialogContent>
    </Dialog>

      <SubmissionRequiredDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        htmlUrl={assignment.htmlUrl}
        onMarkDoneAnyway={() => {
          // Let the confirm popup fade out, then play the same finish as
          // "Mark done": fill, glide closed, and only then save (saving
          // removes the row, which would otherwise yank this window away).
          setConfirmOpen(false);
          completeTimers.current.push(setTimeout(() => runCompletion(() => onToggleComplete(assignment.id, true)), 220));
        }}
      />
    </>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{children}</h3>;
}

function PropChip({ children, tone }: { children: ReactNode; tone?: string }) {
  return (
    <span
      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 text-[12.5px] font-medium text-foreground-muted"
      style={tone ? { color: tone, background: `color-mix(in srgb, ${tone} 11%, transparent)` } : undefined}
    >
      {children}
    </span>
  );
}

/** Graded: the score as a small ring in the class color. */
function ScoreRing({ value, color, label }: { value: number; color: string; label: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex size-[76px] shrink-0 items-center justify-center rounded-[18px] bg-[var(--surface)]/70 shadow-[inset_0_0_0_1px_var(--border)]">
      <svg width="64" height="64" className="-rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="6" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      <span className="absolute text-[12.5px] font-bold tabular-nums tracking-[-0.02em] text-foreground">{label}</span>
    </div>
  );
}


function IconButton({ label, onClick, href, className, children }: { label: string; onClick?: () => void; href?: string; className?: string; children: ReactNode }) {
  const cls = cn(
    "flex size-9 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,transform] duration-200 hover:bg-overlay-hover hover:text-foreground active:scale-90",
    className
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={cls}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>
      {children}
    </button>
  );
}

/**
 * The AI summary: opens the moment you ask (with a soft shimmer while the
 * model thinks), then the text fades in as the card glides to its height.
 * Everything stays inside the rounded card — no glow spilling past the
 * corners, and no fading wrapper that flattens it mid-animation.
 */
function AiSummary({ loading, text, onDismiss }: { loading: boolean; text: string | null; onDismiss: () => void }) {
  const open = loading || !!text;
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="ai-summary"
          initial={{ height: 0 }}
          animate={{ height: "auto" }}
          exit={{ height: 0 }}
          transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
          className="overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="ai-summary relative mb-5 rounded-[16px] px-4 pb-4 pt-3.5"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-accent">
                <Sparkles className={cn("size-3.5", loading && "ai-sparkle-pulse")} />
                {loading ? "Reading the instructions…" : "Summary"}
              </span>
              {!loading && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Hide summary"
                  className="-mr-1.5 flex size-6 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <SmoothHeight>
              <AnimatePresence mode="popLayout" initial={false}>
                {loading ? (
                  <motion.div key="shimmer" exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-col gap-2 py-1">
                    <span className="ai-shimmer h-3 w-[92%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[78%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[55%] rounded-full" />
                  </motion.div>
                ) : (
                  <motion.p
                    key="text"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
                    className="text-[14px] leading-relaxed text-foreground"
                  >
                    {text}
                  </motion.p>
                )}
              </AnimatePresence>
            </SmoothHeight>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Glides its height as its content changes (shimmer → text) instead of snapping. */
function SmoothHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | "auto">("auto");
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div initial={false} animate={{ height: h }} transition={{ duration: 0.38, ease: [0.32, 0.72, 0, 1] }} className="overflow-hidden">
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

// Radix's own Close needs the primitive directly (DialogContent renders its
// own by default, disabled above via showClose so this header can control
// its position inline with the title instead of absolutely in the corner).
function DialogPrimitiveClose() {
  return (
    <DialogPrimitive.Close
      aria-label="Close"
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,transform] duration-200 hover:bg-overlay-hover hover:text-foreground active:scale-90"
    >
      <X className="size-[18px]" />
    </DialogPrimitive.Close>
  );
}
