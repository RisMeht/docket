"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";

type Criterion = { id: string; title: string; detail: string | null; possible: number; earned: number | null; rating: string | null; comment: string | null };

/** How the teacher scored each part of the rubric (live from Canvas). */
export function RubricFeedback({ assignmentId, color }: { assignmentId: string; color: string }) {
  const { data } = useSWR<{ criteria: Criterion[] }>(`/api/assignments/${assignmentId}/rubric`, fetcher, { revalidateOnFocus: false });
  const criteria = data?.criteria ?? [];
  if (!criteria.length) return null;
  const scored = criteria.some((c) => c.earned != null);
  return (
    <section className="glass-control rounded-[var(--radius-xl)] p-4">
      <p className="text-[14px] font-semibold tracking-tight text-foreground">Rubric</p>
      <ul className="mt-2.5 flex flex-col gap-2.5">
        {criteria.map((c) => {
          const ratio = c.earned != null && c.possible ? Math.max(0, Math.min(1, c.earned / c.possible)) : null;
          return (
            <li key={c.id}>
              <div className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-foreground">{c.title}</span>
                <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-foreground-muted">
                  {c.earned != null ? `${c.earned}/${c.possible}` : `${c.possible} pts`}
                </span>
              </div>
              {ratio != null && (
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                  <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: color }} />
                </div>
              )}
              {c.rating && <p className="mt-1 text-[12px] text-foreground-muted">{c.rating}</p>}
              {c.comment && <p className="mt-1 rounded-[10px] bg-overlay-hover px-2.5 py-1.5 text-[12.5px] leading-snug text-foreground">{c.comment}</p>}
            </li>
          );
        })}
      </ul>
      {!scored && <p className="mt-2 text-[11.5px] text-foreground-subtle">Not scored on the rubric yet.</p>}
    </section>
  );
}
