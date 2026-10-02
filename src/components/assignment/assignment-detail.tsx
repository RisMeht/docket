"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mutate as globalMutate } from "swr";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ExternalLink, Star, CheckCircle2, Circle, Sparkles, Loader2, CalendarClock, Award, CloudCheck, Flag, NotebookPen } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge, PRIORITY_META } from "@/components/status-badge";
import { formatDueDate } from "@/lib/format";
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

/** A small "icon + value" fact, the way Apple's own detail screens (Health,
 * Wallet, Settings) lay out metadata — read top to bottom at a glance,
 * instead of a row of same-weight chips competing for attention. */
function Fact({ icon: Icon, children }: { icon: typeof CalendarClock; children: ReactNode }) {
  return (
    <span className="glass-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-foreground">
      <Icon className="size-3.5 text-foreground-muted" />
      {children}
    </span>
  );
}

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
  const showAside = needsSubmission || alreadySubmitted;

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

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("flex max-h-[88vh] w-full max-w-2xl flex-col gap-0 overflow-y-auto p-0 lg:max-w-6xl lg:overflow-hidden", showAside && "lg:h-[86vh]", completing && "done-closing")} showClose={false}>
        {/* Header: a soft wash of the course's color behind glass chips,
            so each class feels like its own place. */}
        <div className="relative shrink-0 overflow-hidden px-6 pb-4 pt-5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{ background: `radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, ${assignment.course.color} 26%, transparent), transparent 60%)` }}
          />
          <div className={cn("done-bar absolute inset-x-0 top-0 h-1 bg-[#22c55e]", completing && "is-on")} />

          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="glass-control inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-[12px] font-semibold text-foreground">
                <span className="size-2 shrink-0 rounded-full" style={{ background: assignment.course.color }} />
                <span className="truncate">{assignment.course.name}</span>
              </span>
              <DialogTitle className="mt-3 text-balance text-[24px] font-semibold leading-tight tracking-tight sm:text-[26px]">
                {assignment.name}
              </DialogTitle>
              {dueRelative && (
                <p className={cn("mt-1 text-[14px] font-medium", overdueish ? "text-danger" : "text-foreground-muted")}>{dueRelative}</p>
              )}
            </div>
            <DialogPrimitiveClose />
          </div>

          <div className="relative mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={assignment.status} className="glass-control rounded-full px-3 py-1.5 text-[12.5px]" />
            <Fact icon={CalendarClock}>{formatDueDate(assignment.dueAt, timezone)}</Fact>
            {assignment.pointsPossible != null && (
              <Fact icon={Award}>
                {assignment.score != null ? `${assignment.score} / ${assignment.pointsPossible} pts` : `${assignment.pointsPossible} pts`}
              </Fact>
            )}
          </div>

          <div className="relative mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (completing) return;
                if (isDone) {
                  // Close first, save after the window has faded (the row may
                  // leave the list, e.g. the Done tab).
                  onOpenChange(false);
                  completeTimers.current.push(setTimeout(() => onToggleComplete(assignment.id, false), 240));
                } else if (needsSubmission) {
                  setConfirmOpen(true);
                } else {
                  runCompletion(() => onToggleComplete(assignment.id, true));
                }
              }}
              className={cn(
                "relative isolate flex items-center gap-2 overflow-hidden rounded-full px-4 py-2 text-[13.5px] font-semibold transition-[color,box-shadow,transform] duration-300 active:scale-[0.97]",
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
            <button
              onClick={() => onToggleStar(assignment.id, !assignment.starred)}
              aria-label={assignment.starred ? "Unstar" : "Star"}
              title={assignment.starred ? "Starred" : "Star"}
              className={cn(
                "glass-control flex size-9 items-center justify-center rounded-full transition-[color,transform] duration-200 active:scale-90",
                assignment.starred ? "text-warning" : "text-foreground-muted hover:text-foreground"
              )}
            >
              <Star className={cn("size-4 transition-transform duration-300", assignment.starred && "scale-110 fill-warning")} />
            </button>
            {assignment.htmlUrl && (
              <a
                href={assignment.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open in Canvas"
                title="Open in Canvas"
                className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"
              >
                <ExternalLink className="size-4" />
              </a>
            )}
            <SlidingSegment
              className="sm:ml-auto"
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

        </div>

        {/* Instructions lead; turning it in sits right beside them on
            wide screens and directly below on phones. */}
        {/* Phones scroll the whole sheet (header included) so the header
            doesn't eat half the screen; wide screens scroll each column. */}
        <div className={cn("flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto", showAside && "lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:overflow-hidden")}>
          <div className="p-4 sm:p-5 lg:overflow-y-auto">
            <div className="glass-control rounded-[var(--radius-xl)] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">Instructions</h3>
                {assignment.description && <span className="text-[12px] text-foreground-subtle">{readMins} min read</span>}
              </div>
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
                    className="ml-1 flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-[12px] font-semibold text-accent transition-colors hover:brightness-95 disabled:opacity-50"
                  >
                    {summarizing ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                    {summarizing ? "Summarizing…" : "Summarize"}
                  </button>
                </div>
              )}
            </div>
            <AnimatePresence>
              {aiSummary && (
                <motion.div
                  // Clip only while it grows/shrinks: left on, the clip cut
                  // the soft glow around the card into a hard rectangle.
                  initial={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 20, transitionEnd: { overflow: "visible" } }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
                  transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className="ai-glow relative flex items-start gap-2.5 rounded-[var(--radius-lg)] p-4 text-[14px] leading-relaxed text-foreground">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    {aiSummary}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {assignment.description ? (
              <div
                className="canvas-content max-w-[68ch] leading-[1.75] text-foreground"
                style={{ fontSize: textSize }}
                dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(assignment.description) }}
              />
            ) : (
              <p className="rounded-[var(--radius-md)] bg-overlay-hover px-4 py-6 text-center text-[13.5px] text-foreground-muted">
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
            </div>
            <label className="glass-control mt-4 flex items-start gap-3 rounded-[var(--radius-xl)] px-5 py-4">
              <NotebookPen className="mt-[3px] size-4 shrink-0 text-foreground-subtle" />
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => void persistNotes(assignment.id, notes)}
                placeholder="Add a private note…"
                rows={1}
                className="field-sizing-content min-h-6 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
              />
            </label>
            <AssignmentComments assignmentId={assignment.id} timezone={timezone} />
          </div>

          {showAside && (
          <aside className="flex flex-col gap-3 p-4 pt-0 sm:p-5 sm:pt-0 lg:overflow-y-auto lg:overscroll-contain lg:pl-0 lg:pt-5">
            {canTurnIn ? (
              <div className="glass-control flex shrink-0 flex-col rounded-[var(--radius-xl)] p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[18px] font-semibold tracking-tight text-foreground">{alreadySubmitted ? "Submit again" : "Turn it in"}</h3>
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
              <div className="glass-control flex shrink-0 flex-col items-center gap-2 rounded-[var(--radius-xl)] px-5 py-7 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
                  <CloudCheck className="size-6" />
                </span>
                <p className="mt-1 text-[17px] font-semibold tracking-tight text-foreground">Turned in</p>
                <p className="text-[13px] text-foreground-muted">
                  {submittedAt ? `Submitted ${submittedAt.toRelative()}` : "Canvas has your submission"}
                  {submittedLate && <span className="font-medium text-warning"> · late</span>}
                </p>
                {assignment.score != null && assignment.pointsPossible != null && (
                  <p className="mt-1 rounded-full bg-overlay-hover px-3 py-1 text-[13px] font-semibold tabular-nums text-foreground">
                    Graded · {assignment.score} / {assignment.pointsPossible}
                  </p>
                )}
                {docketTypes.length > 0 && !locked && (
                  <button
                    onClick={() => setResubmitting(true)}
                    className="mt-2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                  >
                    Submit again
                  </button>
                )}
              </div>
            ) : null}
            {alreadySubmitted && !resubmitting && <SubmissionHistory assignmentId={assignment.id} timezone={timezone} />}
            {!canTurnIn && !alreadySubmitted && (
              // Quizzes, discussions, recordings… still happen on Canvas —
              // say so plainly and make it one tap away.
              <div className="glass-control flex shrink-0 flex-col items-center gap-2 rounded-[var(--radius-xl)] px-5 py-7 text-center">
                {submissionType && (
                  <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <submissionType.icon className="size-5" />
                  </span>
                )}
                <p className="mt-1 text-[17px] font-semibold tracking-tight text-foreground">Turn it in on Canvas</p>
                <p className="max-w-[32ch] text-[13px] text-foreground-muted">
                  {submissionType ? `This one's a ${submissionType.label.toLowerCase()}, ` : "This one "}
                  which Canvas handles itself. It&apos;ll show as done here once you finish.
                </p>
                {assignment.htmlUrl && (
                  <a
                    href={assignment.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-tint mt-3 flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
                  >
                    Open in Canvas <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            )}
          </aside>
          )}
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

// Radix's own Close needs the primitive directly (DialogContent renders its
// own by default, disabled above via showClose so this header can control
// its position inline with the title instead of absolutely in the corner).
function DialogPrimitiveClose() {
  return (
    <DialogPrimitive.Close className="glass-control flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground">
      <X className="size-3.5" />
    </DialogPrimitive.Close>
  );
}
