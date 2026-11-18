"use client";

import { friendlyCourseName } from "@/lib/course-name";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, RefreshCw, Sparkles } from "@/components/icons";
import { gpaPoints } from "@/lib/grades";
import type { CourseDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Overview = {
  summary: string;
  focus: string;
  classes: { id: string; estimate: number | null; outlook: "up" | "steady" | "down"; note: string }[];
};

const letter = (s: number) => (s >= 93 ? "A" : s >= 90 ? "A-" : s >= 87 ? "B+" : s >= 83 ? "B" : s >= 80 ? "B-" : s >= 77 ? "C+" : s >= 73 ? "C" : s >= 70 ? "C-" : s >= 67 ? "D+" : s >= 60 ? "D" : "F");
const KEY = "docket-grades-ai";
const CACHE_HOURS = 20;

/**
 * The Grades page's AI outlook: one read across every class (where each is
 * heading, an estimated end-of-term GPA, and the best move this week). Runs
 * by itself and is kept for the day.
 */
export function AiGradesOverview({ courses, onOpen }: { courses: CourseDTO[]; onOpen?: (id: string) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [state, setState] = useState<"loading" | "done" | "error" | "off">("loading");
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (force = false) => {
    if (!force) {
      try {
        const cached = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at: number; data: Overview } | null;
        if (cached && Date.now() - cached.at < CACHE_HOURS * 3_600_000) {
          setData(cached.data);
          setState("done");
          return;
        }
      } catch {
        // no cache
      }
    }
    setState("loading");
    setError(null);
    try {
      const res = await fetch("/api/ai/grades-overview", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (res.status === 501) return setState("off");
      if (!res.ok) throw new Error(json.error ?? "Couldn't read your grades right now.");
      setData(json);
      setState("done");
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: json })); } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read your grades right now.");
      setState("error");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void run(), 0);
    return () => clearTimeout(t);
  }, [run]);

  if (state === "off") return null;
  const byId = new Map(courses.map((c) => [c.id, c]));
  const rows = (data?.classes ?? []).filter((c) => byId.has(c.id));
  const estimated = rows.filter((r) => r.estimate != null);
  const gpa = estimated.length ? estimated.reduce((n, r) => n + gpaPoints(r.estimate!), 0) / estimated.length : null;

  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5 sm:p-6">
      <span aria-hidden className="pointer-events-none absolute -left-20 -top-24 size-64 rounded-full bg-accent opacity-15 blur-3xl" />
      <div className="relative flex items-center gap-2">
        <Sparkles className="size-4 text-accent" weight="duotone" />
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-foreground">AI outlook</h2>
        <span className="text-[12px] text-foreground-subtle">Where each class is heading</span>
        <button type="button" onClick={() => void run(true)} disabled={state === "loading"} aria-label="Read again" title="Read again" className="ml-auto flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover hover:text-foreground disabled:opacity-40">
          <RefreshCw className={cn("size-3.5", state === "loading" && "animate-spin")} />
        </button>
      </div>

      {state === "loading" && !data && (
        <div className="relative mt-4 flex flex-col gap-2.5">
          <p className="text-[13px] text-foreground-muted">Reading every class&apos;s scores and trends…</p>
          {[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded-[12px] bg-overlay-hover" />)}
        </div>
      )}
      {state === "error" && !data && <p className="relative mt-3 text-[13px] text-danger">{error}</p>}

      {data && (
        <div className="relative mt-4 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <div className="rounded-[18px] bg-overlay-hover px-4 py-3.5">
              <p className="text-[12px] font-semibold text-foreground-muted">Estimated GPA by the end</p>
              <p className="mt-1 text-[34px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground">{gpa != null ? gpa.toFixed(2) : "–"}</p>
              <p className="mt-1 text-[11px] text-foreground-subtle">Unweighted, from the estimates</p>
            </div>
            {data.summary && <p className="text-[14px] leading-relaxed text-foreground">{data.summary}</p>}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <ul className="flex flex-col divide-y divide-border/70 overflow-hidden rounded-[16px] bg-surface/40">
              {rows.map((r) => {
                const c = byId.get(r.id)!;
                return (
                  <li key={r.id}>
                    <button type="button" onClick={() => onOpen?.(r.id)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-overlay-hover">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-foreground">{friendlyCourseName(c.courseCode, c.name)}</span>
                        {r.note && <span className="block truncate text-[12px] text-foreground-muted">{r.note}</span>}
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{c.currentScore != null ? `${Math.round(c.currentScore)}%` : "–"}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-foreground-subtle" />
                      <span className={cn("flex w-[72px] shrink-0 items-center justify-end gap-1 text-[15px] font-bold tabular-nums", r.outlook === "up" ? "text-success" : r.outlook === "down" ? "text-danger" : "text-foreground")}>
                        <span aria-label={r.outlook === "up" ? "Heading up" : r.outlook === "down" ? "Heading down" : "Steady"}>{r.outlook === "up" ? "↑" : r.outlook === "down" ? "↓" : "→"}</span>
                        {r.estimate != null ? letter(r.estimate) : "?"}
                        <span className="text-[11px] font-semibold opacity-70">{r.estimate != null ? `${Math.round(r.estimate)}%` : ""}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {data.focus && (
              <p className="rounded-[12px] bg-accent-soft px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-foreground">
                <span className="font-semibold text-accent">This week: </span>
                {data.focus}
              </p>
            )}
            <p className="text-[11px] text-foreground-subtle">Estimates from your scores, trends, missing and upcoming work. Teachers may weight things differently. Open a class for a deeper read with rubrics and outcomes.</p>
          </div>
        </div>
      )}
    </section>
  );
}
