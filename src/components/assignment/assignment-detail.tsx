"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Star, CheckCircle2, Circle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea, Label } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { formatDueDate } from "@/lib/format";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";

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
  const isDone = assignment.status === "completed";

  useEffect(() => {
    setNotes(assignment.personalNotes ?? "");
  }, [assignment.id, assignment.personalNotes]);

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-sm text-foreground-muted">
            <span className="size-2 rounded-full" style={{ background: assignment.course.color }} />
            {assignment.course.name}
          </div>
          <DialogTitle className="pr-6">{assignment.name}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
            <StatusBadge status={assignment.status} />
            <span>{formatDueDate(assignment.dueAt, timezone)}</span>
            {assignment.pointsPossible != null && <span>· {assignment.pointsPossible} pts</span>}
            {assignment.score != null && <span>· Scored {assignment.score}</span>}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
          <Button
            size="sm"
            variant={isDone ? "secondary" : "primary"}
            onClick={() => onToggleComplete(assignment.id, !isDone)}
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

        <div>
          <Label className="mb-2 block">Priority</Label>
          <div className="inline-flex rounded-[var(--radius-md)] bg-surface-2 p-1">
            {PRIORITIES.map((p) => (
              <button
                key={p.label}
                onClick={() => setPriority(p.key)}
                className={cn(
                  "rounded-[var(--radius-sm)] px-3 py-1.5 text-[13px] font-medium transition-all",
                  assignment.priority === p.key
                    ? "bg-surface text-foreground shadow-[var(--shadow-sm)]"
                    : "text-foreground-muted hover:text-foreground"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {assignment.description && (
          <div>
            <Label className="mb-2 block">Description</Label>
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
      </DialogContent>
    </Dialog>
  );
}
