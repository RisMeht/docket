"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { RefreshCw, Target } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { cn } from "@/lib/utils";

type Estimate = {
  estimate: number | null;
  letter?: string;
  basis: "outcomes" | "rubrics" | null;
  count?: number;
  agrees?: boolean | null;
  summary?: string;
  strengths?: string[];
  focus?: string;
};

const CACHE_HOURS = 20;

/**
 * Docket's AI estimate of where a class grade lands. It reads every score,
 * the rubric criteria and teacher comments on graded work, learning-outcome
 * mastery (standards-based classes), work waiting for a grade, missing work
 * and what's coming up. Runs on its own (no button) and is kept for the day,
 * so opening a class doesn't spend an AI call every time.
 */
export function AiGradeEstimate({ courseId, compact = false }: { courseId: string; color?: string; compact?: boolean }) {
  const key = `docket-grade-est2-${courseId}`;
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
  // No outcome or rubric scores yet: nothing to estimate from, so say so quietly.
  if (state === "done" && data && data.estimate == null) {
    return compact ? null : (
      <p className="glass-note text-[13px] text-foreground-muted">No grade estimate yet: it only uses learning-outcome and rubric scores, and this class has none in Canvas so far.</p>
    );
  }
  const est = data?.estimate ?? null;

  return (
    <section className={cn("relative overflow-hidden", compact ? "rounded-[16px] bg-accent-soft/60 p-3.5" : "glass rounded-[var(--radius-xl)] p-5")}>
      <div className="relative flex items-center gap-2">
        <Target className="size-4 text-accent" weight="duotone" />
        <p className="text-[13px] font-semibold text-foreground">Grade estimate</p>
        <span className="rounded-full bg-overlay-hover px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">Not your real grade</span>
        <button type="button" onClick={() => void run(true)} disabled={state === "loading"} aria-label="Estimate again" title="Estimate again" className="ml-auto flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover hover:text-foreground disabled:opacity-40">
          <RefreshCw className={cn("size-3.5", state === "loading" && "animate-spin")} />
        </button>
      </div>

      {state === "loading" && !data && (
        <div className="relative mt-3">
          <p className="text-[13px] text-foreground-muted">Reading your learning outcomes and rubric scores…</p>
          <div className="mt-3 h-10 w-40 animate-pulse rounded-[12px] bg-overlay-hover" />
        </div>
      )}

      {state === "error" && !data && <p className="relative mt-3 text-[13px] text-danger">{error}</p>}

      {data && est != null && (
        <div className="relative mt-3">
          <p className={cn("font-bold leading-none tracking-[-0.04em] tabular-nums text-foreground", compact ? "text-[30px]" : "text-[44px]")}>
            {data.letter}
            <span className={cn("ml-2 font-semibold text-foreground-muted", compact ? "text-[16px]" : "text-[22px]")}>{Math.round(est)}%</span>
          </p>
          <p className="mt-1.5 text-[13px] text-foreground-muted">From {data.count} {data.basis === "outcomes" ? "learning outcome" : "rubric"} score{data.count === 1 ? "" : "s"} only. Missing work and points aren&apos;t counted.</p>
          {data.agrees === false && <p className="mt-2 rounded-[12px] bg-warning/12 px-3 py-2 text-[13px] font-medium text-foreground">This is far from your Canvas grade, so your teacher likely weighs other things too. Trust Canvas.</p>}
          {data.summary && <p className="mt-3 text-[14px] leading-relaxed text-foreground"><span className="font-semibold">Why: </span>{data.summary}</p>}
          {!!data.strengths?.length && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.strengths.map((s) => <span key={s} className="max-w-full truncate rounded-full bg-success/12 px-2.5 py-1 text-[12px] font-semibold text-success">{s}</span>)}
            </div>
          )}
          {data.focus && <p className="mt-3 rounded-[12px] bg-surface/70 px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-foreground"><span className="font-semibold text-accent">Next: </span>{data.focus}</p>}
          <p className="mt-3 text-[11px] text-foreground-subtle">An estimate, not your grade. Teachers may weigh things differently.</p>
        </div>
      )}
    </section>
  );
}

type Saved = { pct: number; letter: string; basis: "outcomes" | "rubrics"; count: number; agrees: boolean | null; summary: string; at: string };

/** Saved estimates for every class, and quietly fills in the ones that are
 * missing or a day old (no AI: the number and plain reasons only). */
export function useGradeEstimates(courseIds: string[]) {
  const { data, mutate } = useSWR<{ estimates: Record<string, Saved> }>("/api/ai/grade-insight", fetcher, { revalidateOnFocus: false });
  const ran = useRef(false);
  useEffect(() => {
    if (!data || ran.current) return;
    ran.current = true;
    const stale = courseIds.filter((id) => { const e = data.estimates[id]; return !e || Date.now() - Date.parse(e.at) > 20 * 3_600_000; }).slice(0, 12);
    if (!stale.length) return;
    void (async () => {
      for (const id of stale) await fetch("/api/ai/grade-insight", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId: id, quick: true }) }).catch(() => {});
      void mutate();
    })();
  }, [data, courseIds, mutate]);
  return data?.estimates ?? {};
}

/** One line on a Grades row: the estimate, clearly labelled, with why on hover. Hidden when it disagrees with Canvas. */
export function EstimateNote({ e }: { e?: Saved }) {
  if (!e || e.agrees === false) return null;
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-foreground-muted" title={e.summary}>
      <AskMark className="size-3" />
      <span><span className="font-semibold text-foreground">Estimate {e.letter}</span> · from {e.count} {e.basis === "outcomes" ? "outcome" : "rubric"} score{e.count === 1 ? "" : "s"}, not your real grade</span>
    </span>
  );
}
