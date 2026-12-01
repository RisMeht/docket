"use client";

import { useState } from "react";
import { TrendingUp } from "@/components/icons";
import { projectGrade } from "@/lib/grade-projection";
import { AiGradeEstimate } from "@/components/grades/ai-grade-estimate";
import type { AssignmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const letter = (s: number) => (s >= 93 ? "A" : s >= 90 ? "A-" : s >= 87 ? "B+" : s >= 83 ? "B" : s >= 80 ? "B-" : s >= 77 ? "C+" : s >= 73 ? "C" : s >= 70 ? "C-" : s >= 67 ? "D+" : s >= 60 ? "D" : "F");

/**
 * Where a class grade is headed: an instant projection from the student's own
 * scores (missing work at zero vs. caught up), and an AI read of the grade on
 * request. Lives inside a class on the Grades page.
 */
/** The projection for one class, from its assignments as of `now`. */
export function projectionFor(currentScore: number | null, assignments: AssignmentDTO[], now: number, rubricPct: (a: AssignmentDTO) => number | null = () => null) {
  return projectGrade({
    currentScore,
    assignments: assignments.map((a) => ({
      pointsPossible: a.pointsPossible,
      score: a.score,
      excused: a.excused,
      missing: a.status === "missing" || a.status === "overdue",
      pending: !!a.submittedAt && a.score == null,
      upcoming: !!a.dueAt && new Date(a.dueAt).getTime() >= now && !a.submittedAt,
      rubricPct: rubricPct(a),
    })),
  });
}

/** One line under a class on Grades: where it's headed, before you open it. */
export function PredictionNote({ currentScore, assignments, now }: { currentScore: number | null; assignments: AssignmentDTO[]; now: number }) {
  const p = projectionFor(currentScore, assignments, now);
  if (p.likely == null || currentScore == null) return null;
  const end = p.missingCount && p.ifMissingStays != null ? p.ifMissingStays : p.likely;
  const delta = end - currentScore;
  const catchUp = p.missingCount > 0 && p.ifCaughtUp != null && p.ifCaughtUp - end >= 1 ? p.ifCaughtUp : null;
  // An early guess that matches today's grade says nothing new.
  if (Math.abs(delta) < 1 && catchUp == null && p.confidence === "low") return null;
  const keep = catchUp != null && letter(catchUp) === letter(currentScore);
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-foreground-muted">
      <TrendingUp className="size-3 shrink-0 text-foreground-subtle" weight="duotone" />
      {catchUp != null ? (
        <span>
          Turn in {p.missingCount} missing to {keep ? "keep" : "reach"} <span className="font-semibold tabular-nums text-success">{letter(catchUp)}</span>
          <span className="text-foreground-subtle"> · {letter(end)} if not</span>
        </span>
      ) : (
        <span>
          Headed for <span className="font-semibold tabular-nums text-foreground">{letter(end)} {Math.round(end)}%</span>
          {Math.abs(delta) >= 1 && <span className={cn("ml-1 font-semibold", delta > 0 ? "text-success" : "text-danger")}>{delta > 0 ? "↑" : "↓"}</span>}
          {p.confidence === "low" && <span className="text-foreground-subtle"> · early guess</span>}
        </span>
      )}
    </span>
  );
}

export function GradeOutlook({ courseId, currentScore, assignments, rubricPct }: { courseId: string; currentScore: number | null; assignments: AssignmentDTO[]; rubricPct: (a: AssignmentDTO) => number | null }) {
  const [openedAt] = useState(() => Date.now());
  const p = projectionFor(currentScore, assignments, openedAt, rubricPct);

  if (p.likely == null && p.now == null) return null;
  const tiles = [
    { label: "Now", value: p.now },
    p.missingCount ? { label: "If missing stays at 0", value: p.ifMissingStays, warn: true } : { label: "Likely by the end", value: p.likely },
    p.missingCount ? { label: `If you turn in ${p.missingCount}`, value: p.ifCaughtUp, good: true } : null,
  ].filter(Boolean) as { label: string; value: number | null; warn?: boolean; good?: boolean }[];

  return (
    <div className="px-2 pb-2 pt-1">
      <div className="flex items-center gap-2 px-1 pb-2">
        <TrendingUp className="size-4 text-accent" weight="duotone" />
        <p className="text-[13px] font-semibold text-foreground">Where it&apos;s headed</p>
        <span className="ml-auto text-[11px] text-foreground-subtle">{p.confidence === "high" ? "Based on lots of grades" : p.confidence === "medium" ? "Based on a few grades" : "Early guess"}</span>
      </div>
      <div className={cn("grid gap-2", tiles.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {tiles.map((t) => (
          <div key={t.label} className={cn("rounded-[14px] px-3 py-2.5", t.warn ? "bg-danger/10" : t.good ? "bg-success/10" : "bg-overlay-hover")}>
            <p className={cn("text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em]", t.warn ? "text-danger" : t.good ? "text-success" : "text-foreground")}>
              {t.value != null ? letter(t.value) : "–"}
              <span className="ml-1.5 text-[12px] font-semibold opacity-75">{t.value != null ? `${Math.round(t.value)}%` : ""}</span>
            </p>
            <p className="mt-1 text-[11px] leading-tight text-foreground-muted">{t.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-2.5">
        <AiGradeEstimate courseId={courseId} compact />
      </div>
      <p className="mt-2 px-1 text-[11px] text-foreground-subtle">Estimates use your points. Your teacher may weight categories differently.</p>
    </div>
  );
}
