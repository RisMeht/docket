"use client";

import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import useSWR from "swr";
import { AiGradeEstimate } from "@/components/grades/ai-grade-estimate";
import { TrendingUp, Target, SlidersHorizontal } from "@/components/icons";
import { WhatIfDialog } from "@/components/grades/what-if-dialog";
import { GradeGoal } from "@/components/grades/grade-goal";
import { BiggestWins } from "@/components/grades/biggest-wins";
import { useGradeGoals } from "@/lib/use-grade-goals";
import { classPercent, neededOnFinal, runningPercents, type GradeGroup } from "@/lib/grades";
import { fetcher, type AssignmentDTO, type CourseDTO } from "@/lib/types";
import { useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";
import { openAssignment } from "@/lib/open-item";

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

function Trend({ points, color, compact = false }: { points: { at: string; pct: number }[]; color: string; compact?: boolean }) {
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
        {compact ? <span className="text-[12px] font-semibold text-foreground-muted">Trend</span> : <span className="text-[24px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-foreground">{last.toFixed(1)}%</span>}
        <span className={cn("text-[13px] font-semibold tabular-nums", delta >= 0 ? "text-success" : "text-danger")}>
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

/** Letter for a percent on the usual US scale. */
function letterFor(pct: number) {
  const scale: [number, string][] = [[93, "A"], [90, "A-"], [87, "B+"], [83, "B"], [80, "B-"], [77, "C+"], [73, "C"], [70, "C-"], [67, "D+"], [60, "D"]];
  return scale.find(([min]) => pct >= min)?.[1] ?? "F";
}
const CUTOFFS = [93, 90, 87, 83, 80, 77, 73, 70, 67, 60];

/** "What do I need on X?": pick a real upcoming assignment, so its points
 * and category are already known. Custom points only for something else. */
function NeedCalculator({ groups, weighted, upcoming, current, offset, goal }: { groups: GradeGroup[]; weighted: boolean; upcoming: AssignmentDTO[]; current: number | null; offset: number; goal: number | null }) {
  // Default: your goal for the class, else hold on to the letter you have.
  const keep = goal ?? (current != null ? CUTOFFS.find((c) => current >= c) ?? 60 : 90);
  const [target, setTarget] = useState(String(keep));
  const [pick, setPick] = useState(upcoming[0]?.id ?? "custom");
  const [points, setPoints] = useState("100");
  const chosen = upcoming.find((a) => a.id === pick);
  const p = chosen?.pointsPossible ?? Number(points);
  const groupId = chosen ? groups.find((g) => g.items.some((i) => i.id === chosen.canvasId))?.id ?? null : groups[groups.length - 1]?.id ?? null;
  const t = Number(target);
  // The model is Docket's own maths; shift the goal by how far it sits from
  // Canvas's grade, so answers match the number the student sees.
  const need = Number.isFinite(t) && p > 0 ? neededOnFinal(groups, weighted, t - offset, weighted ? groupId : null, p) : null;
  const needPct = need != null ? (need / p) * 100 : null;
  const label = chosen ? chosen.name : "it";
  let verdict: React.ReactNode = "Pick an assignment and a goal.";
  let tone = "";
  if (need != null && needPct != null) {
    if (need <= 0) { verdict = <>You&apos;re safe: even a zero on {label} keeps you at {t}% or above.</>; tone = "is-good"; }
    else if (needPct > 100) { verdict = <>{t}% isn&apos;t reachable with {label} alone. Full marks still gets you closer.</>; tone = "is-bad"; }
    else { verdict = <>Score at least <b className="font-semibold text-foreground">{Math.ceil(need * 10) / 10} / {p}</b> ({needPct.toFixed(0)}%) on {label} to stay at {t}% ({letterFor(t)}).</>; tone = needPct > 90 ? "is-warn" : "is-good"; }
  }
  const field = "glass-field h-11 w-full rounded-[12px] px-3 text-[14px] tabular-nums outline-none";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="flex min-w-0 flex-col gap-1 text-[12px] font-semibold text-foreground-subtle">
          On
          <select className={cn(field, "appearance-none truncate")} value={pick} onChange={(e) => setPick(e.target.value)}>
            {upcoming.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.pointsPossible} pts</option>)}
            <option value="custom">Something else…</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-foreground-subtle">
          Goal %
          <input className={field} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
      </div>
      {!chosen && (
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-foreground-subtle">
          Points it&apos;s worth
          <input className={field} inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />
        </label>
      )}
      <p className={cn("grade-verdict", tone)}>{verdict}</p>
    </div>
  );
}

/** Score as Canvas shows it: points, or the letter/complete grade. */
function scoreText(a: AssignmentDTO) {
  if (a.excused) return "Excused";
  if (a.score != null && a.pointsPossible) return `${+a.score.toFixed(2)} / ${a.pointsPossible}`;
  return a.grade ?? "Graded";
}
function band(pct: number | null) {
  if (pct == null) return "var(--foreground-subtle)";
  return pct >= 90 ? "var(--success)" : pct >= 80 ? "#2f8fd6" : pct >= 70 ? "var(--warning)" : "var(--danger)";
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
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{o.title}</span>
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

/** A class's Grades tab: where you stand, your scores, what's still out,
 * and what you need next. Live from Canvas (grade model), not stored. */
export function CourseGrades({ course, assignments }: { course: CourseDTO; assignments: AssignmentDTO[] }) {
  const { data: live, error } = useSWR<{ weighted: boolean; groups: GradeGroup[] }>(`/api/courses/${course.id}/grade-model`, fetcher, { revalidateOnFocus: false });
  const [whatIf, setWhatIf] = useState(false);
  const { goals } = useGradeGoals();
  const [showAll, setShowAll] = useState(false);
  const mine = useMemo(() => assignments.filter((a) => a.courseId === course.id && !a.hidden), [assignments, course.id]);
  // Without Canvas's category model (an extension connection, or Canvas
  // down), work from the synced assignments as one group.
  const data = useMemo<{ weighted: boolean; groups: GradeGroup[] } | undefined>(() => live ?? (error ? { weighted: false, groups: [{ id: "all", name: "All work", weight: null, items: mine.map((a) => ({ id: a.canvasId, name: a.name, points: a.pointsPossible, score: a.score, excused: a.excused })) }] } : undefined), [live, error, mine]);
  const graded = useMemo(
    () => mine.filter((a) => !a.excused && (a.score != null || (!!a.grade && a.submissionStatus === "graded"))).sort((x, y) => (y.dueAt ?? y.submittedAt ?? "").localeCompare(x.dueAt ?? x.submittedAt ?? "")),
    [mine]
  );
  const waiting = useMemo(() => mine.filter((a) => a.submittedAt && a.score == null && !a.grade && !a.excused), [mine]);
  const missing = useMemo(() => mine.filter((a) => a.status === "missing"), [mine]);
  const [now] = useState(() => Date.now());
  const upcoming = useMemo(
    () => mine
      .filter((a) => a.score == null && !a.submittedAt && a.pointsPossible && a.status !== "completed" && (!a.dueAt || new Date(a.dueAt).getTime() > now - 86_400_000))
      .sort((x, y) => (x.dueAt ?? "9").localeCompare(y.dueAt ?? "9"))
      .slice(0, 12),
    [mine, now]
  );
  const trend = useMemo(
    () => runningPercents(graded.filter((a) => a.score != null && a.pointsPossible).map((a) => ({ at: a.dueAt ?? a.submittedAt ?? "", score: a.score as number, possible: a.pointsPossible as number })).filter((a) => a.at)),
    [graded]
  );
  const groups = useMemo(() => data?.groups ?? [], [data]);
  const computed = data ? classPercent(groups, data.weighted) : null;
  // Canvas's own number wins: it applies drop rules Docket can't see.
  const pct = course.currentScore ?? computed;
  const letter = course.currentGrade ?? (pct != null ? letterFor(pct) : null);
  // How far Docket's maths sits from Canvas's number (drop rules, missing
  // work Canvas already counts): every "what if" is shifted by this.
  const offset = pct != null && computed != null ? pct - computed : 0;
  // A flat line says nothing; only show the trend when it actually moved.
  const moves = trend.length >= 2 && Math.max(...trend.map((t) => t.pct)) - Math.min(...trend.map((t) => t.pct)) >= 1;

  // One useful sentence: the missing work that would help most, or the
  // lowest recent score.
  const insight = useMemo(() => {
    if (missing.length && data) {
      const best = missing
        .map((a) => ({ a, to: a.pointsPossible ? classPercent(groups, data.weighted, { [a.canvasId]: a.pointsPossible }) : null }))
        .filter((x): x is { a: AssignmentDTO; to: number } => x.to != null)
        .sort((x, y) => y.to - x.to)[0];
      if (best && computed != null && best.to - computed >= 0.5) return { tone: "is-bad", text: <>Turning in <b className="font-semibold text-foreground">{best.a.name}</b> could raise your grade to about {Math.min(100, best.to + offset).toFixed(1)}%.</> };
      return { tone: "is-bad", text: <>{missing.length} missing {missing.length === 1 ? "assignment counts" : "assignments count"} against you.</> };
    }
    const scored = graded.filter((a) => a.score != null && a.pointsPossible);
    if (!scored.length) return null;
    const ratio = (a: AssignmentDTO) => (a.score as number) / (a.pointsPossible as number);
    const low = [...scored].sort((x, y) => ratio(x) - ratio(y))[0];
    const lowPct = ratio(low) * 100;
    if (lowPct >= 99.5) return { tone: "is-good", text: <>Full marks on everything graded so far.</> };
    return { tone: "", text: <>Lowest recent score: <b className="font-semibold text-foreground">{low.name}</b> at {lowPct.toFixed(0)}%.</> };
  }, [missing, graded, data, groups, computed, offset]);

  const scoreRow = (a: AssignmentDTO) => {
              const pc = a.score != null && a.pointsPossible ? (a.score / a.pointsPossible) * 100 : null;
              return (
                <li key={a.id}>
                  <button onClick={() => openAssignment(a.id)} className="grade-row">
                    <span className="grade-row-bar" style={{ background: band(pc) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-foreground">{a.name}</span>
                      <span className="block text-[12px] text-foreground-subtle">
                        {a.dueAt ? new Date(a.dueAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "No due date"}
                        {a.late ? " · Late" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[14px] font-semibold tabular-nums text-foreground">{scoreText(a)}</span>
                      {pc != null && <span className="block text-[12px] font-semibold tabular-nums" style={{ color: band(pc) }}>{pc.toFixed(0)}%</span>}
                    </span>
                  </button>
                </li>
              );
            };

  return (
    <div className="flex flex-col gap-4">
      {/* Where you stand */}
      <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[230px] flex-1">
            <p className="text-[13px] font-medium text-foreground-muted">Current grade</p>
            <p className="mt-1 flex items-baseline gap-3">
              <span className="text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-foreground">{pct != null ? `${pct.toFixed(1)}%` : letter ?? "—"}</span>
              {letter && pct != null && <span className="grade-letter" style={{ "--chip": course.color } as React.CSSProperties}>{letter}</span>}
            </p>
            <p className="mt-2 text-[13px] text-foreground-subtle">{course.currentScore != null ? "As Canvas shows it" : computed != null ? "Worked out from your scores" : "No graded work yet"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <GradeGoal courseId={course.id} current={pct} />
            <button onClick={() => setWhatIf(true)} className="grade-whatif"><SlidersHorizontal className="size-4" /> Try what-if scores</button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="grade-stat"><b>{graded.length}</b><span>Graded</span></div>
          <div className="grade-stat"><b>{waiting.length}</b><span>Waiting for a grade</span></div>
          <div className={cn("grade-stat", missing.length > 0 && "is-bad")}><b>{missing.length}</b><span>Missing</span></div>
        </div>
        {insight && <p className={cn("grade-verdict mt-4", insight.tone)}>{insight.text}</p>}
        {moves && <div className="mt-4"><Trend points={trend} color={course.color} compact /></div>}
      </section>

      {/* Docket's AI estimate: scores, rubrics, outcomes and missing work together. */}
      <AiGradeEstimate courseId={course.id} color={course.color} />

      {/* Scores, newest first; tap one for the assignment and feedback */}
      <Card
        title="Your scores"
        icon={<TrendingUp className="size-4 text-accent" />}
        action={graded.length > 6 ? <button onClick={() => setShowAll((v) => !v)} className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-accent hover:bg-accent-soft">{showAll ? "Show fewer" : `All ${graded.length}`}</button> : undefined}
      >
        {graded.length === 0 ? (
          <p className="py-3 text-[13px] text-foreground-muted">Nothing graded yet. Scores show up here as teachers post them.</p>
        ) : (
          <>
            <ul className="-mx-2 flex flex-col">{graded.slice(0, 6).map(scoreRow)}</ul>
            {/* The rest slide open and closed instead of popping in. */}
            <AnimatePresence initial={false}>
              {showAll && graded.length > 6 && (
                <Collapse key="more-scores">
                  <ul className="-mx-2 flex flex-col">{graded.slice(6).map(scoreRow)}</ul>
                </Collapse>
              )}
            </AnimatePresence>
          </>
        )}
        {waiting.length > 0 && (
          <div className="mt-3 rounded-[14px] bg-overlay-hover px-3.5 py-2.5">
            <p className="text-[12px] font-semibold text-foreground-muted">Turned in, waiting for a grade</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {waiting.slice(0, 5).map((a) => (
                <li key={a.id}><button onClick={() => openAssignment(a.id)} className="max-w-full truncate text-left text-[13px] font-medium text-foreground hover:text-accent">{a.name}</button></li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {data && <BiggestWins courses={[course]} assignments={mine} model={data} single />}

      <Card title="What do I need?" icon={<Target className="size-4 text-accent" />}>
        {data ? <NeedCalculator key={goals[course.id] ?? "none"} groups={groups} weighted={data.weighted} upcoming={upcoming} current={pct} offset={offset} goal={goals[course.id] ?? null} /> : <p className="py-3 text-[13px] text-foreground-muted">Loading…</p>}
      </Card>

      {/* Categories, only when there's more than one to compare */}
      {data && groups.filter((g) => g.items.length).length > 1 && (
        <Card title="Where your grade comes from">
          <ul className="flex flex-col gap-3">
            {groups.filter((g) => g.items.length).map((g) => {
              const done = g.items.filter((i) => !i.excused && !i.omit && i.points && i.score != null);
              const earned = done.reduce((n, i) => n + (i.score ?? 0), 0);
              const possible = done.reduce((n, i) => n + (i.points ?? 0), 0);
              const gp = possible ? (earned / possible) * 100 : null;
              return (
                <li key={g.id}>
                  <div className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{g.name}</span>
                    {data.weighted && g.weight != null && <span className="rounded-full bg-overlay-hover px-2 py-px text-[11px] font-semibold text-foreground-muted">{g.weight}% of grade</span>}
                    <span className="w-14 shrink-0 text-right text-[14px] font-semibold tabular-nums text-foreground">{gp != null ? `${gp.toFixed(0)}%` : "—"}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, gp ?? 0)}%`, background: band(gp) }} />
                  </div>
                  <p className="mt-1 text-[12px] text-foreground-subtle">{possible ? `${+earned.toFixed(1)} of ${+possible.toFixed(1)} points · ` : ""}{done.length} of {g.items.length} graded</p>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Outcomes courseCanvasId={course.canvasId} color={course.color} />

      <WhatIfDialog courseId={course.id} name={course.courseCode ?? course.name} color={course.color} open={whatIf} onOpenChange={setWhatIf} />
    </div>
  );
}
