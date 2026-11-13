"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "@/components/icons";
import { cn } from "@/lib/utils";

type Estimate = {
  summary: string;
  strengths: string[];
  focus: string;
  estimate: number | null;
  low: number | null;
  high: number | null;
  confidence: "low" | "medium" | "high";
  projection?: { now: number | null; scoredCount: number; missingCount: number; pendingCount: number };
  outcomes?: { count: number; mastered: number; pct: number | null };
  rubricCount?: number;
};

const letter = (s: number) => (s >= 93 ? "A" : s >= 90 ? "A-" : s >= 87 ? "B+" : s >= 83 ? "B" : s >= 80 ? "B-" : s >= 77 ? "C+" : s >= 73 ? "C" : s >= 70 ? "C-" : s >= 67 ? "D+" : s >= 60 ? "D" : "F");
const CACHE_HOURS = 20;

/**
 * Docket's AI estimate of where a class grade lands. It reads every score,
 * the rubric criteria and teacher comments on graded work, learning-outcome
 * mastery (standards-based classes), work waiting for a grade, missing work
 * and what's coming up. Runs on its own (no button) and is kept for the day,
 * so opening a class doesn't spend an AI call every time.
 */
export function AiGradeEstimate({ courseId, color, compact = false }: { courseId: string; color?: string; compact?: boolean }) {
  const key = `docket-grade-ai-${courseId}`;
  const [data, setData] = useState<Estimate | null>(null);
  const [state, setState] = useState<"loading" | "done" | "error" | "off">("loading");
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (force = false) => {
    if (!force) {
      try {
        const cached = JSON.parse(localStorage.getItem(key) ?? "null") as { at: number; data: Estimate } | null;
        if (cached && Date.now() - cached.at < CACHE_HOURS * 3_600_000) {
          setData(cached.data);
          setState("done");
          return;
        }
      } catch {
        // no cache, fine
      }
    }
    setState("loading");
    setError(null);
    try {
      const res = await fetch("/api/ai/grade-insight", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId }) });
      const json = await res.json().catch(() => ({}));
      if (res.status === 501) return setState("off");
      if (!res.ok) throw new Error(json.error ?? "Couldn't estimate this grade right now.");
      setData(json);
      setState("done");
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data: json })); } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't estimate this grade right now.");
      setState("error");
    }
  }, [courseId, key]);

  useEffect(() => {
    // Read the cache (or ask the AI) once the card is on screen.
    const t = setTimeout(() => void run(), 0);
    return () => clearTimeout(t);
  }, [run]);

  if (state === "off") return null;
  const est = data?.estimate ?? null;
  const basis = data
    ? [
        data.projection?.scoredCount ? `${data.projection.scoredCount} graded` : null,
        data.rubricCount ? `${data.rubricCount} rubric${data.rubricCount === 1 ? "" : "s"}` : null,
        data.outcomes?.count ? `${data.outcomes.count} outcomes (${data.outcomes.mastered} mastered)` : null,
        data.projection?.pendingCount ? `${data.projection.pendingCount} waiting for a grade` : null,
      ].filter(Boolean).join(" · ")
    : "";

  return (
    <section className={cn("relative overflow-hidden", compact ? "rounded-[16px] bg-accent-soft/60 p-3.5" : "glass rounded-[var(--radius-xl)] p-5")}>
      {!compact && <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full opacity-25 blur-3xl" style={{ background: color ?? "var(--accent)" }} />}
      <div className="relative flex items-center gap-2">
        <Sparkles className="size-4 text-accent" weight="duotone" />
        <p className="text-[13px] font-semibold text-foreground">AI grade estimate</p>
        {data && <span className="rounded-full bg-overlay-hover px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">{data.confidence === "high" ? "High confidence" : data.confidence === "medium" ? "Medium confidence" : "Early estimate"}</span>}
        <button type="button" onClick={() => void run(true)} disabled={state === "loading"} aria-label="Estimate again" title="Estimate again" className="ml-auto flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover hover:text-foreground disabled:opacity-40">
          <RefreshCw className={cn("size-3.5", state === "loading" && "animate-spin")} />
        </button>
      </div>

      {state === "loading" && !data && (
        <div className="relative mt-3">
          <p className="text-[13px] text-foreground-muted">Reading your scores, rubrics and learning outcomes…</p>
          <div className="mt-3 h-10 w-40 animate-pulse rounded-[12px] bg-overlay-hover" />
          <div className="mt-3 h-3 w-full animate-pulse rounded-full bg-overlay-hover" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded-full bg-overlay-hover" />
        </div>
      )}

      {state === "error" && !data && <p className="relative mt-3 text-[13px] text-danger">{error}</p>}

      {data && (
        <div className="relative mt-3">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className={cn("font-bold leading-none tracking-[-0.04em] tabular-nums text-foreground", compact ? "text-[30px]" : "text-[44px]")}>
              {est != null ? letter(est) : "?"}
              {est != null && <span className={cn("ml-2 font-semibold text-foreground-muted", compact ? "text-[16px]" : "text-[22px]")}>{Math.round(est)}%</span>}
            </p>
            {data.low != null && data.high != null && <p className="pb-1 text-[13px] text-foreground-muted">likely {Math.round(data.low)}–{Math.round(data.high)}% by the end</p>}
          </div>
          {data.summary && <p className="mt-3 text-[14px] leading-relaxed text-foreground">{data.summary}</p>}
          {data.strengths.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.strengths.map((s) => (
                <span key={s} className="rounded-full bg-success/12 px-2.5 py-1 text-[12px] font-semibold text-success">{s}</span>
              ))}
            </div>
          )}
          {data.focus && (
            <p className="mt-3 rounded-[12px] bg-surface/70 px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-foreground">
              <span className="font-semibold text-accent">Best move: </span>
              {data.focus}
            </p>
          )}
          {basis && <p className="mt-3 text-[11px] text-foreground-subtle">Based on {basis}. Teachers may weight things differently.</p>}
        </div>
      )}
    </section>
  );
}
