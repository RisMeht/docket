"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { TrendingUp, Target, SlidersHorizontal } from "@/components/icons";
import { WhatIfDialog } from "@/components/grades/what-if-dialog";
import { classPercent, neededOnFinal, runningPercents, type GradeGroup } from "@/lib/grades";
import { fetcher, type AssignmentDTO, type CourseDTO } from "@/lib/types";
import { useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

function Card({ title, icon, action, children }: { title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)]">
      <div className="flex items-center gap-2 px-4 pb-2 pt-3.5">
        {icon}
        <h3 className="text-[14px] font-semibold tracking-tight text-foreground">{title}</h3>
        <span className="flex-1" />
        {action}
      </div>
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

function Trend({ points, color }: { points: { at: string; pct: number }[]; color: string }) {
  if (points.length < 2) return <p className="py-3 text-[13px] text-foreground-muted">A trend shows up after a few graded assignments.</p>;
  const W = 560;
  const H = 120;
  const values = points.map((p) => p.pct);
  const lo = Math.max(0, Math.floor((Math.min(...values) - 5) / 5) * 5);
  const hi = Math.min(100, Math.ceil((Math.max(...values) + 3) / 5) * 5);
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / Math.max(1, hi - lo)) * H;
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ");
  const last = points[points.length - 1].pct;
  const first = points[0].pct;
  const delta = last - first;
  return (
    <div>
      <div className="flex items-end justify-between pb-2">
        <span className="text-[26px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-foreground">{last.toFixed(1)}%</span>
        <span className={cn("text-[12.5px] font-semibold tabular-nums", delta >= 0 ? "text-success" : "text-danger")}>
          {delta >= 0 ? "+" : ""}
          {delta.toFixed(1)} since {new Date(points[0].at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </span>
      </div>
      <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-28 w-full overflow-visible" role="img" aria-label={`Grade trend from ${first.toFixed(0)} to ${last.toFixed(0)} percent`}>
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        <path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#trend-fill)" />
        <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden className="absolute size-3 -translate-y-1/2 translate-x-1/2 rounded-full ring-2 ring-[var(--surface)]" style={{ right: 0, top: `${(y(last) / H) * 100}%`, background: color }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-foreground-subtle">
        <span>{lo}%</span>
        <span>{hi}%</span>
      </div>
    </div>
  );
}

function FinalCalculator({ groups, weighted }: { groups: GradeGroup[]; weighted: boolean }) {
  const [target, setTarget] = useState("90");
  const [points, setPoints] = useState("100");
  const [group, setGroup] = useState<string>(groups[groups.length - 1]?.id ?? "");
  const t = Number(target);
  const p = Number(points);
  const need = Number.isFinite(t) && Number.isFinite(p) && p > 0 ? neededOnFinal(groups, weighted, t, weighted ? group : null, p) : null;
  const needPct = need != null ? (need / p) * 100 : null;
  let verdict: React.ReactNode = "Enter a goal and what the work is worth.";
  if (need != null && needPct != null) {
    if (need <= 0) verdict = <>You&apos;re already past {t}%. Even a zero keeps you there.</>;
    else if (needPct > 100) verdict = <>{t}% isn&apos;t reachable with just this one item. Even full marks lands lower.</>;
    else verdict = <>You need <b className="font-semibold text-foreground">{need.toFixed(1)} of {p} ({needPct.toFixed(0)}%)</b> to finish on {t}%.</>;
  }
  const field = "glass-field h-10 w-full rounded-[10px] px-3 text-[14px] tabular-nums outline-none";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">
          Goal %
          <input className={field} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">
          Points it&apos;s worth
          <input className={field} inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />
        </label>
      </div>
      {weighted && groups.length > 0 && (
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">
          Counts in
          <select className={cn(field, "appearance-none")} value={group} onChange={(e) => setGroup(e.target.value)}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} {g.weight != null ? `(${g.weight}%)` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="glass-note rounded-[12px] px-3.5 py-2.5 text-[13.5px] leading-snug text-foreground-muted">{verdict}</p>
    </div>
  );
}

type Rollups = {
  rollups?: { scores?: { score?: number | null; links?: { outcome?: string | number } }[] }[];
  linked?: { outcomes?: { id: number | string; title: string; mastery_points?: number | null; points_possible?: number | null }[] };
};

/** Learning outcomes and how close you are to mastery. Hidden when the
 * class doesn't use outcomes. */
function Outcomes({ courseCanvasId, color }: { courseCanvasId: string; color: string }) {
  const { data: me } = useCanvas<{ id: number }>("/users/self/profile");
  const { data } = useCanvas<Rollups>(me ? `/courses/${courseCanvasId}/outcome_rollups` : null, { "user_ids[]": String(me?.id ?? ""), "include[]": ["outcomes"] });
  const outcomes = new Map((data?.linked?.outcomes ?? []).map((o) => [String(o.id), o]));
  const rows = (data?.rollups?.[0]?.scores ?? []).filter((s) => s.score != null && outcomes.has(String(s.links?.outcome)));
  if (!rows.length) return null;
  return (
    <Card title="Learning outcomes" icon={<Target className="size-4 text-accent" />}>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const o = outcomes.get(String(r.links?.outcome))!;
          const max = o.points_possible || o.mastery_points || 4;
          const mastered = o.mastery_points != null && (r.score as number) >= o.mastery_points;
          return (
            <li key={String(o.id)}>
              <div className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">{o.title}</span>
                <span className={cn("text-[12px] font-semibold", mastered ? "text-success" : "text-foreground-muted")}>{mastered ? "Mastered" : "Building"}</span>
                <span className="w-12 shrink-0 text-right text-[13px] font-semibold tabular-nums text-foreground">
                  {(r.score as number).toFixed(1)}/{max}
                </span>
              </div>
              <div className="relative mt-1.5 h-1.5 rounded-full bg-overlay-hover-strong">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, ((r.score as number) / max) * 100)}%`, background: mastered ? "var(--success)" : color }} />
                {o.mastery_points != null && <span className="absolute -top-0.5 h-2.5 w-0.5 rounded bg-foreground/60" style={{ left: `${Math.min(100, (o.mastery_points / max) * 100)}%` }} />}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** A class's Grades tab: the trend, where the points come from, and the
 * "what do I need" calculator. Live from Canvas (grade model), not stored. */
export function CourseGrades({ course, assignments }: { course: CourseDTO; assignments: AssignmentDTO[] }) {
  const { data } = useSWR<{ weighted: boolean; groups: GradeGroup[] }>(`/api/courses/${course.id}/grade-model`, fetcher, { revalidateOnFocus: false });
  const [whatIf, setWhatIf] = useState(false);
  const trend = useMemo(
    () =>
      runningPercents(
        assignments
          .filter((a) => a.courseId === course.id && a.score != null && a.pointsPossible && !a.excused)
          .map((a) => ({ at: a.dueAt ?? a.submittedAt ?? "", score: a.score as number, possible: a.pointsPossible as number }))
          .filter((a) => a.at)
      ),
    [assignments, course.id]
  );
  const groups = data?.groups ?? [];
  const current = data ? classPercent(groups, data.weighted) : null;

  return (
    <div className="flex flex-col gap-4">
      <Card
        title="Trend"
        icon={<TrendingUp className="size-4 text-accent" />}
        action={
          <button onClick={() => setWhatIf(true)} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-accent hover:bg-accent-soft">
            <SlidersHorizontal className="size-3.5" /> What if
          </button>
        }
      >
        <Trend points={trend} color={course.color} />
      </Card>

      <Card title="Where your grade comes from" icon={<Target className="size-4 text-accent" />}>
        {!data ? (
          <p className="py-3 text-[13px] text-foreground-muted">Loading categories…</p>
        ) : groups.length === 0 ? (
          <p className="py-3 text-[13px] text-foreground-muted">This class doesn&apos;t split work into categories.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {groups.map((g) => {
              const graded = g.items.filter((i) => !i.excused && !i.omit && i.points && i.score != null);
              const earned = graded.reduce((n, i) => n + (i.score ?? 0), 0);
              const possible = graded.reduce((n, i) => n + (i.points ?? 0), 0);
              const pct = possible ? (earned / possible) * 100 : null;
              return (
                <li key={g.id}>
                  <div className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">{g.name}</span>
                    {data.weighted && g.weight != null && <span className="rounded-full bg-overlay-hover px-2 py-px text-[11px] font-semibold text-foreground-muted">{g.weight}% of grade</span>}
                    <span className="w-14 shrink-0 text-right text-[13.5px] font-semibold tabular-nums text-foreground">{pct != null ? `${pct.toFixed(0)}%` : "No grades"}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, pct ?? 0)}%`, background: course.color }} />
                  </div>
                  <p className="mt-1 text-[11.5px] text-foreground-subtle">
                    {graded.length} graded of {g.items.length}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {current != null && <p className="mt-3 text-[12px] text-foreground-subtle">Worked out from these categories: {current.toFixed(1)}%.</p>}
      </Card>

      <Card title="What do I need?">
        {data ? <FinalCalculator groups={groups} weighted={data.weighted} /> : <p className="py-3 text-[13px] text-foreground-muted">Loading…</p>}
      </Card>

      <Outcomes courseCanvasId={course.canvasId} color={course.color} />

      <WhatIfDialog courseId={course.id} name={course.courseCode ?? course.name} color={course.color} open={whatIf} onOpenChange={setWhatIf} />
    </div>
  );
}
