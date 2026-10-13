"use client";

import { useState } from "react";
import useSWR from "swr";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { RotateCcw } from "@/components/icons";
import { classPercent, type GradeGroup } from "@/lib/grades";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Try scores on upcoming or past work and see where the class grade lands. */
export function WhatIfDialog({ courseId, name, color, open, onOpenChange }: { courseId: string; name: string; color: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data, error, isLoading } = useSWR<{ weighted: boolean; groups: GradeGroup[] }>(open ? `/api/courses/${courseId}/grade-model` : null, fetcher, { revalidateOnFocus: false });
  const [whatIf, setWhatIf] = useState<Record<string, number | null>>({});
  const groups = data?.groups ?? [];
  const now = data ? classPercent(groups, data.weighted) : null;
  const projected = data ? classPercent(groups, data.weighted, whatIf) : null;
  const changed = Object.keys(whatIf).length > 0;
  const delta = now != null && projected != null ? projected - now : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88dvh] max-w-xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b border-border px-5 pb-4 pt-5">
          <DialogTitle className="text-[19px]">What if</DialogTitle>
          <p className="text-[12.5px] text-foreground-muted">{name}: type a score to see how your grade would change. Nothing is saved.</p>
          <div className="mt-3 flex items-end gap-3">
            <span className="text-[34px] font-semibold leading-none tracking-tight tabular-nums" style={{ color }}>
              {projected != null ? `${projected.toFixed(1)}%` : "—"}
            </span>
            {changed && delta != null && Math.abs(delta) >= 0.05 && (
              <span className={cn("mb-1 text-[13px] font-semibold tabular-nums", delta > 0 ? "text-success" : "text-danger")}>
                {delta > 0 ? "+" : ""}
                {delta.toFixed(1)} from {now!.toFixed(1)}%
              </span>
            )}
            {changed && (
              <button onClick={() => setWhatIf({})} className="mb-0.5 ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                <RotateCcw className="size-3.5" /> Reset
              </button>
            )}
          </div>
          {data && <p className="mt-1.5 text-[11.5px] text-foreground-subtle">{data.weighted ? "Categories are weighted, like Canvas." : "Every point counts the same."} Dropped-lowest rules aren&apos;t applied, so it&apos;s a close estimate.</p>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {isLoading ? (
            <p className="px-2 py-6 text-center text-[13px] text-foreground-subtle">Loading your class…</p>
          ) : error ? (
            <p className="px-2 py-6 text-center text-[13px] text-foreground-subtle">Couldn&apos;t load this class from Canvas.</p>
          ) : (
            groups.map((g) => (
              <section key={g.id} className="mb-3">
                <div className="flex items-baseline justify-between px-2 pb-1">
                  <h3 className="text-[13px] font-semibold text-foreground">{g.name}</h3>
                  {data?.weighted && g.weight != null && <span className="text-[12px] font-medium text-foreground-subtle">{g.weight}%</span>}
                </div>
                <ul>
                  {g.items
                    .filter((it) => !it.omit && it.points)
                    .map((it) => {
                      const val = it.id in whatIf ? whatIf[it.id] : it.score;
                      const edited = it.id in whatIf;
                      return (
                        <li key={it.id} className={cn("flex items-center gap-2 rounded-[10px] px-2 py-1.5", edited && "bg-accent-soft")}>
                          <span className={cn("min-w-0 flex-1 truncate text-[13px]", it.excused ? "text-foreground-subtle line-through" : "text-foreground")}>{it.name}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            disabled={it.excused}
                            value={val ?? ""}
                            placeholder="–"
                            onChange={(e) => {
                              const v = e.target.value;
                              setWhatIf((cur) => ({ ...cur, [it.id]: v === "" ? null : Math.max(0, Number(v)) }));
                            }}
                            className="glass-field h-8 w-16 rounded-[8px] px-2 text-right text-[13px] tabular-nums outline-none"
                          />
                          <span className="w-12 shrink-0 text-[12px] tabular-nums text-foreground-subtle">/ {it.points}</span>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
