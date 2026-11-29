"use client";

import { useMemo } from "react";
import { GraduationCap, Loader2 } from "@/components/icons";
import { gpaPoints } from "@/lib/grades";
import { useCanvas } from "@/lib/use-canvas";
import type { CourseDTO } from "@/lib/types";

type PastCourse = {
  id: number;
  name: string;
  course_code?: string;
  term?: { name?: string } | null;
  enrollments?: { type?: string; computed_final_score?: number | null; computed_final_grade?: string | null; computed_current_score?: number | null; computed_current_grade?: string | null }[];
};

/** Finished classes and their final grades, with a GPA across them. Live
 * from Canvas; archived classes Docket already knows are folded in. */
export function PastClasses({ archived }: { archived: CourseDTO[] }) {
  const { data, loading, error } = useCanvas<PastCourse[]>("/users/self/courses", { enrollment_state: "completed", "include[]": ["total_scores", "term"], per_page: "100" }, { all: true });

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; name: string; code: string | null; term: string | null; score: number | null; grade: string | null }[] = [];
    for (const c of data ?? []) {
      const e = c.enrollments?.find((x) => x.type === "student") ?? c.enrollments?.[0];
      const score = e?.computed_final_score ?? e?.computed_current_score ?? null;
      seen.add(String(c.id));
      out.push({ key: String(c.id), name: c.name, code: c.course_code ?? null, term: c.term?.name ?? null, score, grade: e?.computed_final_grade ?? e?.computed_current_grade ?? null });
    }
    for (const c of archived) {
      if (seen.has(c.canvasId)) continue;
      out.push({ key: c.id, name: c.name, code: c.courseCode, term: c.term, score: c.finalScore ?? c.currentScore, grade: c.finalGrade ?? c.currentGrade });
    }
    return out;
  }, [data, archived]);

  const byTerm = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const r of rows) m.set(r.term ?? "Other", [...(m.get(r.term ?? "Other") ?? []), r]);
    return [...m].sort((a, b) => b[0].localeCompare(a[0]));
  }, [rows]);

  const scored = rows.filter((r) => r.score != null);
  const gpa = scored.length ? scored.reduce((n, r) => n + gpaPoints(r.score as number), 0) / scored.length : null;

  if (loading) {
    return (
      <div className="mt-4 flex items-center justify-center gap-2 py-16 text-[13px] text-foreground-muted">
        <Loader2 className="size-4 animate-spin" /> Loading past classes
      </div>
    );
  }
  if (!rows.length) {
    return (
      <section className="glass mt-4 flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center">
        <GraduationCap className="size-7 text-foreground-subtle" />
        <p className="t-headline text-foreground">{error ? "Past classes need a Canvas token" : "No finished classes yet"}</p>
        <p className="t-callout max-w-sm text-foreground-muted">{error ? "Connect Canvas with a token in Settings to see final grades from earlier terms." : "When a term ends, its final grades and your GPA show up here."}</p>
      </section>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-5">
      {gpa != null && (
        <section className="glass flex items-center gap-4 rounded-[var(--radius-xl)] px-5 py-4">
          <span className="text-[32px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-foreground">{gpa.toFixed(2)}</span>
          <div>
            <p className="text-[14px] font-semibold text-foreground">Past classes GPA</p>
            <p className="text-[13px] text-foreground-muted">Across {scored.length} finished {scored.length === 1 ? "class" : "classes"} on a 4.0 scale. An estimate from final percents, so your school&apos;s transcript may differ.</p>
          </div>
        </section>
      )}
      {byTerm.map(([term, list]) => (
        <section key={term}>
          <p className="glass-text mb-2 w-fit rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted">{term}</p>
          <div className="glass overflow-hidden rounded-[var(--radius-xl)]">
            {list.map((r, i) => (
              <div key={r.key} className={`flex items-center gap-3 px-4 py-3.5 ${i ? "border-t border-border" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-foreground">{r.code ?? r.name}</p>
                  {r.code && r.code !== r.name && <p className="truncate text-[13px] text-foreground-muted">{r.name}</p>}
                </div>
                <div className="text-right">
                  <p className="text-[18px] font-semibold leading-none tabular-nums text-foreground">{r.grade ?? (r.score != null ? `${r.score.toFixed(0)}%` : "—")}</p>
                  {r.score != null && <p className="mt-1 text-[12px] tabular-nums text-foreground-subtle">{r.score.toFixed(1)}%</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
