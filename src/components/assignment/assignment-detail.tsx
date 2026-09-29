"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mutate as globalMutate } from "swr";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ExternalLink, Copy, Minus, Plus, Star, CheckCircle2, Circle, Sparkles, Loader2, CalendarClock, Award, CloudCheck } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Textarea, Label } from "@/components/ui/input";
import { StatusBadge, PRIORITY_META } from "@/components/status-badge";
import { formatDueDate } from "@/lib/format";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { SubmissionRequiredDialog } from "@/components/assignment/submission-required-dialog";
import { SubmitPanel } from "@/components/assignment/submit-panel";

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
  useEffect(() => {
    if (open) setCompleting(false);
  }, [open]);

  // Plays the done state inside the dialog, closes it, and only then runs
  // `commit` (the list update). The dialog is rendered by the list row, so
  // committing first would unmount it mid-animation.
  function runCompletion(commit: () => void) {
    if (completing) return;
    setCompleting(true);
    completeTimers.current.push(
      setTimeout(() => onOpenChange(false), 820),
      setTimeout(commit, 820 + 420)
    );
  }
  const [textSize, setTextSize] = useState(15);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("docket-desc-size"));
      if (saved >= 13 && saved <= 20) setTextSize(saved);
    } catch {}
  }, []);
  function changeSize(delta: number) {
    const next = Math.min(20, Math.max(13, textSize + delta));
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

  // Reset per assignment only — not on every personalNotes change, so a
  // background refresh can't overwrite what's being typed.
  const [notesFor, setNotesFor] = useState(assignment.id);
  if (notesFor !== assignment.id) {
    setNotesFor(assignment.id);
    setNotes(assignment.personalNotes ?? "");
    setAiSummary(null);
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
      <DialogContent className={cn("flex max-h-[88vh] w-full max-w-2xl flex-col gap-0 overflow-hidden p-0 lg:h-[86vh] lg:max-w-6xl", completing && "done-closing")} showClose={false}>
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

          <div className="relative mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (completing) return;
                if (isDone) {
                  onToggleComplete(assignment.id, false);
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
              className={cn(
                "glass-control flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors",
                assignment.starred ? "text-warning" : "text-foreground-muted hover:text-foreground"
              )}
            >
              <Star className={cn("size-4", assignment.starred && "fill-warning")} />
              {assignment.starred ? "Starred" : "Star"}
            </button>
            {assignment.htmlUrl && (
              <a
                href={assignment.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-control flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground"
              >
                <ExternalLink className="size-4" /> Canvas
              </a>
            )}
            <span aria-hidden className="mx-1 hidden h-6 w-px bg-border sm:block" />
            <StatusBadge status={assignment.status} className="glass-control rounded-full px-3 py-1.5 text-[12.5px]" />
            <Fact icon={CalendarClock}>{formatDueDate(assignment.dueAt, timezone)}</Fact>
            {assignment.pointsPossible != null && (
              <Fact icon={Award}>
                {assignment.score != null ? `${assignment.score} / ${assignment.pointsPossible} pts` : `${assignment.pointsPossible} pts`}
              </Fact>
            )}
            {submissionType && <Fact icon={submissionType.icon}>{submissionType.label}</Fact>}
          </div>

        </div>

        {/* Instructions lead; turning it in sits right beside them on
            wide screens and directly below on phones. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:overflow-hidden">
          <div className="p-4 sm:p-5 lg:overflow-y-auto">
            <div className="glass-control rounded-[var(--radius-xl)] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">Instructions</h3>
                {assignment.description && <span className="text-[12px] text-foreground-subtle">{readMins} min read</span>}
              </div>
              {assignment.description && (
                <div className="flex items-center gap-0.5">
                  <button type="button" aria-label="Smaller text" onClick={() => changeSize(-1)} className="flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
                    <Minus className="size-3.5" />
                  </button>
                  <button type="button" aria-label="Larger text" onClick={() => changeSize(1)} className="flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Copy instructions"
                    onClick={() => {
                      navigator.clipboard?.writeText(descText).then(() => toast.success("Copied"));
                    }}
                    className="flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover"
                  >
                    <Copy className="size-3.5" />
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
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-accent/20 bg-accent-soft p-3.5 text-[14px] leading-relaxed text-foreground">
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
            <div className="glass-control mt-4 grid gap-4 rounded-[var(--radius-xl)] p-5 sm:grid-cols-[auto_1fr] sm:items-start">
              <div>
              <Label className="mb-2 block">Priority</Label>
              <div className="relative inline-flex flex-wrap gap-1">
                {PRIORITIES.map((p) => {
                  const meta = p.key ? PRIORITY_META[p.key] : null;
                  const selected = assignment.priority === p.key;
                  return (
                    <button
                      key={p.label}
                      onClick={() => setPriority(p.key)}
                      className={cn(
                        "relative rounded-full px-3 py-1.5 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200",
                        selected ? "shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)]" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
                      )}
                      style={selected ? { background: meta ? `color-mix(in srgb, ${meta.color} 16%, transparent)` : "var(--overlay-hover-strong)" } : undefined}
                    >
                      <span className="relative" style={selected ? { color: meta ? meta.color : "var(--foreground)" } : undefined}>
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              </div>
              <div>
              <Label className="mb-2 block">Your notes</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => void persistNotes(assignment.id, notes)}
                placeholder="Only you can see this"
                rows={2}
                className="bg-transparent"
              />
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-3 p-4 sm:p-5 lg:overflow-y-auto lg:pl-0">
            {!needsSubmission && !alreadySubmitted && (
              <div className="glass-control flex flex-col items-center justify-center gap-2 rounded-[var(--radius-xl)] p-8 text-center lg:min-h-full">
                <CheckCircle2 className="size-8 text-foreground-subtle" />
                <p className="text-[15px] font-semibold text-foreground">Nothing to submit</p>
                <p className="max-w-[16rem] text-[13px] text-foreground-muted">This one isn&apos;t turned in on Canvas. Mark it done when you&apos;ve finished.</p>
              </div>
            )}
            {needsSubmission && (
              <div className="glass-control flex flex-col rounded-[var(--radius-xl)] p-5 lg:min-h-full">
                <h3 className="text-[18px] font-semibold tracking-tight text-foreground">Turn it in</h3>
                <p className="mt-0.5 text-[13px] leading-relaxed text-foreground-subtle">Goes straight to Canvas. Drafts save as you go.</p>
                <div className="mt-4 flex flex-1 flex-col">
                  <SubmitPanel assignment={assignment} onSubmitted={() => runCompletion(() => globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments")))} />
                </div>
              </div>
            )}

            {alreadySubmitted && (
              <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/50 px-3.5 py-3 text-[13px] font-medium text-foreground">
                <CloudCheck className="size-4 shrink-0 text-success" />
                Submitted to Canvas
              </div>
            )}

          </aside>
        </div>
      </DialogContent>
    </Dialog>

      <SubmissionRequiredDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        htmlUrl={assignment.htmlUrl}
        onMarkDoneAnyway={() => onToggleComplete(assignment.id, true)}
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
