"use client";

import { useEffect, useRef, useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { ExternalLink, Star, CheckCircle2, Circle, Sparkles, Loader2, AlertCircle, ListChecks } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea, Label } from "@/components/ui/input";
import { StatusBadge, PRIORITY_META } from "@/components/status-badge";
import { formatDueDate } from "@/lib/format";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { fetcher } from "@/lib/types";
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
  const [markingCanvasDone, setMarkingCanvasDone] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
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

  const { data: moduleStatus, mutate: mutateModuleStatus } = useSWR<{ eligible: boolean; alreadyDoneOnCanvas?: boolean }>(
    open ? `/api/assignments/${assignment.id}/canvas-module-status` : null,
    fetcher
  );

  async function markDoneOnCanvas() {
    setMarkingCanvasDone(true);
    try {
      const res = await fetch(`/api/assignments/${assignment.id}/canvas-module-status`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't mark this done on Canvas");
      await mutateModuleStatus();
      toast.success("Marked done on Canvas");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't mark this done on Canvas");
    } finally {
      setMarkingCanvasDone(false);
    }
  }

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
      <DialogContent className="flex max-h-[85vh] w-full max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="glass-edge-b shrink-0 border-border/60 px-6 pb-4 pt-6">
          <div className="flex items-center gap-2 text-sm text-foreground-muted">
            <span className="size-2 shrink-0 rounded-full" style={{ background: assignment.course.color }} />
            <span className="truncate">{assignment.course.name}</span>
          </div>
          <DialogTitle className="mt-1 pr-8 text-xl leading-snug">{assignment.name}</DialogTitle>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1.5 rounded-full border border-border-strong bg-overlay-hover-strong px-2.5 py-1 text-[12px] font-medium text-foreground">
              <StatusBadge status={assignment.status} />
            </span>
            <span className="rounded-full border border-border-strong bg-overlay-hover-strong px-2.5 py-1 text-[12px] font-medium text-foreground">
              {formatDueDate(assignment.dueAt, timezone)}
            </span>
            {assignment.pointsPossible != null && (
              <span className="rounded-full border border-border-strong bg-overlay-hover-strong px-2.5 py-1 text-[12px] font-medium text-foreground">
                {assignment.pointsPossible} pts
              </span>
            )}
            {assignment.score != null && (
              <span className="rounded-full bg-success-soft px-2.5 py-1 text-[12px] font-medium text-success">
                Scored {assignment.score}
              </span>
            )}
            {submissionType && (
              <span className="flex items-center gap-1 rounded-full border border-border-strong bg-overlay-hover-strong px-2.5 py-1 text-[12px] font-medium text-foreground">
                <submissionType.icon className="size-3" /> {submissionType.label}
              </span>
            )}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={isDone ? "secondary" : "primary"}
              onClick={() => {
                if (isDone) {
                  onToggleComplete(assignment.id, false);
                } else if (needsSubmission) {
                  setConfirmOpen(true);
                } else {
                  onToggleComplete(assignment.id, true);
                }
              }}
            >
              {isDone ? <CheckCircle2 className="text-success" /> : <Circle />}
              {isDone ? "Completed" : "Mark done"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onToggleStar(assignment.id, !assignment.starred)}>
              <Star className={cn(assignment.starred && "fill-warning text-warning")} />
              {assignment.starred ? "Starred" : "Star"}
            </Button>
            {assignment.htmlUrl && (
              <Button size="sm" variant="ghost" asChild>
                <a href={assignment.htmlUrl} target="_blank" rel="noopener noreferrer">
                  Open in Canvas <ExternalLink />
                </a>
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="flex flex-col gap-4">

        {needsSubmission && (
          <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-warning/25 bg-warning-soft/60 p-3.5 text-[13px] leading-relaxed text-foreground">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>
                This assignment requires a submission on Canvas — checking it off here only tracks it in Docket, it
                doesn&apos;t complete it. Submit it below and Docket updates the moment Canvas confirms it.
              </span>
            </div>
            <SubmitPanel assignment={assignment} />
          </div>
        )}

        {moduleStatus?.eligible && !moduleStatus.alreadyDoneOnCanvas && (
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-accent/25 bg-accent-soft/60 p-3.5 text-[13px]">
            <div className="flex items-center gap-2.5 text-foreground">
              <ListChecks className="size-4 shrink-0 text-accent" />
              This is also a module completion item in Canvas.
            </div>
            <Button size="sm" variant="secondary" onClick={markDoneOnCanvas} disabled={markingCanvasDone}>
              {markingCanvasDone ? "Marking…" : "Also mark done on Canvas"}
            </Button>
          </div>
        )}
        {moduleStatus?.eligible && moduleStatus.alreadyDoneOnCanvas && (
          <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3.5 text-[13px] text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-success" /> Also marked done on Canvas.
          </div>
        )}

        <div>
          <Label className="mb-2 block">Priority</Label>
          <div className="flex flex-wrap gap-1.5">
            {PRIORITIES.map((p) => {
              const meta = p.key ? PRIORITY_META[p.key] : null;
              const selected = assignment.priority === p.key;
              return (
                <motion.button
                  key={p.label}
                  onClick={() => setPriority(p.key)}
                  whileTap={{ scale: 0.95 }}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                    selected ? "border-transparent" : "border-border text-foreground-muted hover:border-border-strong hover:text-foreground"
                  )}
                  style={
                    selected
                      ? { background: meta ? `color-mix(in srgb, ${meta.color} 16%, transparent)` : "var(--overlay-hover-strong)", color: meta ? meta.color : "var(--foreground)" }
                      : undefined
                  }
                >
                  {p.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {assignment.description && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Description</Label>
              <button
                type="button"
                onClick={summarize}
                disabled={summarizing}
                className="flex items-center gap-1.5 text-[12px] font-medium text-accent transition-colors hover:text-accent-hover disabled:opacity-50"
              >
                {summarizing ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                {summarizing ? "Summarizing…" : "AI summary"}
              </button>
            </div>
            <AnimatePresence>
              {aiSummary && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-accent/20 bg-accent-soft p-3 text-[13px] leading-relaxed text-foreground">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    {aiSummary}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div
              className="canvas-content max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface-2 p-4 text-[13px] leading-relaxed text-foreground-muted"
              dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(assignment.description) }}
            />
          </div>
        )}

        <div>
          <Label className="mb-2 block">Your notes</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={saveNotes}
            placeholder="Only you can see this — jot down questions, reminders, or a plan of attack…"
            rows={4}
          />
        </div>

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
