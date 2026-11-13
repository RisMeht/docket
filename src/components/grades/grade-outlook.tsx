"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, TrendingUp } from "@/components/icons";
import { projectGrade } from "@/lib/grade-projection";
import type { AssignmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CALM_EASE } from "@/lib/motion";

type Insight = { summary: string; strengths: string[]; focus: string; estimate: number | null };

const letter = (s: number) => (s >= 93 ? "A" : s >= 90 ? "A-" : s >= 87 ? "B+" : s >= 83 ? "B" : s >= 80 ? "B-" : s >= 77 ? "C+" : s >= 73 ? "C" : s >= 70 ? "C-" : s >= 67 ? "D+" : s >= 60 ? "D" : "F");

/**
 * Where a class grade is headed: an instant projection from the student's own
 * scores (missing work at zero vs. caught up), and an AI read of the grade on
 * request. Lives inside a class on the Grades page.
 */
export function GradeOutlook({ courseId, currentScore, assignments, rubricPct }: { courseId: string; currentScore: number | null; assignments: AssignmentDTO[]; rubricPct: (a: AssignmentDTO) => number | null }) {
  const [openedAt] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [insight, setInsight] = useState<Insight | null>(null);
  const [error, setError] = useState<string | null>(null);
  const p = projectGrade({
    currentScore,
    assignments: assignments.map((a) => ({
      pointsPossible: a.pointsPossible,
      score: a.score,
      excused: a.excused,
      missing: a.status === "missing" || a.status === "overdue",
      pending: !!a.submittedAt && a.score == null,
      upcoming: !!a.dueAt && new Date(a.dueAt).getTime() >= openedAt && !a.submittedAt,
      rubricPct: rubricPct(a),
    })),
  });

  async function explain() {
    setState("loading");
    setError(null);
    try {
      const res = await fetch("/api/ai/grade-insight", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't explain this grade right now.");
      setInsight(data);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't explain this grade right now.");
      setState("error");
    }
  }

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

      <AnimatePresence initial={false} mode="wait">
        {state === "done" && insight ? (
          <motion.div key="insight" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: CALM_EASE }} className="mt-2.5 rounded-[14px] bg-accent-soft px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-accent">
              <Sparkles className="size-3.5" /> Docket&apos;s read{insight.estimate != null ? ` · about ${letter(insight.estimate)} (${Math.round(insight.estimate)}%)` : ""}
            </p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-foreground">{insight.summary}</p>
            {insight.strengths.length > 0 && <p className="mt-1.5 text-[13px] text-foreground-muted">Going well: {insight.strengths.join(", ")}</p>}
            {insight.focus && (
              <p className="mt-2 rounded-[10px] bg-surface/70 px-3 py-2 text-[13px] font-medium text-foreground">
                <span className="font-semibold text-accent">Best move: </span>
                {insight.focus}
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div key="ask" className="mt-2.5 flex flex-wrap items-center gap-2">
            <button type="button" onClick={explain} disabled={state === "loading"} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-4 text-[13px] font-semibold text-accent transition-opacity disabled:opacity-60">
              <Sparkles className={cn("size-3.5", state === "loading" && "animate-pulse")} />
              {state === "loading" ? "Reading your grades…" : "Explain my grade"}
            </button>
            {error && <p className="text-[12px] text-danger">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-2 px-1 text-[11px] text-foreground-subtle">Estimates use your points. Your teacher may weight categories differently.</p>
    </div>
  );
}
