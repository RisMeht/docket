"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mutate as globalMutate } from "swr";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ExternalLink, AlignLeft, Copy, Minus, Plus, Star, CheckCircle2, Circle, Sparkles, Loader2, CalendarClock, Award, CloudCheck } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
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
    <span className="flex items-center gap-1.5 text-[13px] text-foreground-muted">
      <Icon className="size-3.5 shrink-0 text-foreground-subtle" />
      {children}
    </span>
  );
}

function Section({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("glass relative rounded-[var(--radius-lg)] p-4", className)}>{children}</div>;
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
  const alreadySubmitted = Boolean(assignment.submittedAt) && !needsSubmission;

  useEffect(() => {
    setNotes(assignment.personalNotes ?? "");
    setAiSummary(null);
  }, [assignment.id, assignment.personalNotes]);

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

  async function saveNotes() {
    if (notes === (assignment.personalNotes ?? "")) return;
    onUpdated(assignment.id, { personalNotes: notes });
    await fetch(`/api/assignments/${assignment.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personalNotes: notes }),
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
      <DialogContent className={cn("flex max-h-[85vh] w-full max-w-2xl flex-col gap-0 overflow-hidden p-0", completing && "done-closing")} showClose={false}>
        {/* A hairline top edge tinted with the course color — the one place
            in this screen the course's own identity shows through, rather
            than repeating a colored dot next to the name. */}
        <div className="relative h-1 shrink-0 overflow-hidden" style={{ background: assignment.course.color }}>
          <div className={cn("done-bar absolute inset-0 bg-[#22c55e]", completing && "is-on")} />
        </div>

        <div className="shrink-0 px-6 pb-5 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground-subtle">{assignment.course.name}</p>
              <DialogTitle className="mt-0.5 text-[22px] font-semibold leading-snug tracking-tight">
                {assignment.name}
              </DialogTitle>
            </div>
            <DialogPrimitiveClose />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <StatusBadge status={assignment.status} className="text-[13px]" />
            <Fact icon={CalendarClock}>{formatDueDate(assignment.dueAt, timezone)}</Fact>
            {assignment.pointsPossible != null && (
              <Fact icon={Award}>
                {assignment.score != null ? `${assignment.score} / ${assignment.pointsPossible} pts` : `${assignment.pointsPossible} pts`}
              </Fact>
            )}
            {submissionType && <Fact icon={submissionType.icon}>{submissionType.label}</Fact>}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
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
                "relative isolate flex items-center gap-2 overflow-hidden rounded-full px-4 py-2 text-[13px] font-semibold transition-[color,box-shadow,transform] duration-300 active:scale-[0.97]",
                isDone && !completing
                  ? "glass text-success"
                  : "bg-accent text-accent-foreground shadow-[var(--shadow-glow)] hover:brightness-105",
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
              className={cn(
                "glass relative flex size-9 shrink-0 items-center justify-center rounded-full transition-colors",
                assignment.starred ? "text-warning" : "text-foreground-muted hover:text-foreground"
              )}
            >
              <Star className={cn("size-4", assignment.starred && "fill-warning")} />
            </button>
            {assignment.htmlUrl && (
              <a
                href={assignment.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open in Canvas"
                className="glass relative flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"
              >
                <ExternalLink className="size-4" />
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <div className="flex flex-col gap-3">
            {needsSubmission && (
              <Section className="border-accent/15">
                <p className="text-[13px] font-semibold text-foreground">Submit to Canvas</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-foreground-subtle">
                  Checking it off in Docket only tracks it here — submit below and this updates the moment Canvas confirms it.
                </p>
                <div className="mt-3">
                  <SubmitPanel assignment={assignment} onSubmitted={() => runCompletion(() => globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments")))} />
                </div>
              </Section>
            )}

            {alreadySubmitted && (
              <div className="flex items-center gap-2.5 rounded-[var(--radius-lg)] border border-success/20 bg-success-soft/50 px-4 py-3 text-[13px] text-foreground">
                <CloudCheck className="size-4 shrink-0 text-success" />
                Submitted to Canvas
              </div>
            )}

            <Section>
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
                        "relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                        !selected && "text-foreground-muted hover:text-foreground"
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId={`priority-pill-${assignment.id}`}
                          className="absolute inset-0 rounded-full"
                          style={{ background: meta ? `color-mix(in srgb, ${meta.color} 16%, transparent)` : "var(--overlay-hover-strong)" }}
                          transition={{ type: "spring", stiffness: 400, damping: 32 }}
                        />
                      )}
                      <span className="relative" style={selected ? { color: meta ? meta.color : "var(--foreground)" } : undefined}>
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Section>

            {assignment.description && (
              <Section>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <AlignLeft className="size-3.5" />
                    </span>
                    <span className="text-[14px] font-semibold text-foreground">Description</span>
                    <span className="text-[12px] text-foreground-subtle">· {readMins} min read</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="Smaller text" onClick={() => changeSize(-1)} className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
                      <Minus className="size-3.5" />
                    </button>
                    <button type="button" aria-label="Larger text" onClick={() => changeSize(1)} className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
                      <Plus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Copy description"
                      onClick={() => {
                        navigator.clipboard?.writeText(descText).then(() => toast.success("Copied"));
                      }}
                      className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover"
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
                      {summarizing ? "Summarizing…" : "AI summary"}
                    </button>
                  </div>
                </div>
                <AnimatePresence>
                  {aiSummary && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                      animate={{ opacity: 1, height: "auto", marginBottom: 10 }}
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
                <div
                  className="canvas-content leading-[1.75] text-foreground"
                  style={{ fontSize: textSize }}
                  dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(assignment.description) }}
                />
              </Section>
            )}

            <Section>
              <Label className="mb-2 block">Your notes</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={saveNotes}
                placeholder="Only you can see this — jot down questions, reminders, or a plan of attack…"
                rows={4}
                className="bg-transparent"
              />
            </Section>
          </div>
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
    <DialogPrimitive.Close className="glass relative flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground">
      <X className="size-3.5" />
    </DialogPrimitive.Close>
  );
}
