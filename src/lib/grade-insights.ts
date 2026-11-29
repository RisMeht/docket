/*
 * Smart Grades: a number for every class, and the few things worth knowing
 * about your grades right now. Pure maths over data Docket already has (no
 * AI, no extra Canvas calls), so it is instant, free and tested.
 *
 * Canvas leaves a class without a total when a teacher hides it, when the
 * class is graded complete/incomplete, or when work is scored only with a
 * rubric. Canvas then says nothing. Docket works out what it honestly can
 * and says where the number came from.
 */
import { classPercent, type GradeGroup } from "@/lib/grades";

export const LETTERS: [number, string][] = [
  [93, "A"], [90, "A-"], [87, "B+"], [83, "B"], [80, "B-"], [77, "C+"], [73, "C"], [70, "C-"], [67, "D+"], [60, "D"], [0, "F"],
];

export function letterFor(pct: number): string {
  for (const [floor, l] of LETTERS) if (pct >= floor) return l;
  return "F";
}

/** Letter grades some teachers post on a single assignment, as a percent
 * (middle of the band), so a class graded only with letters still averages. */
const LETTER_PCT: Record<string, number> = { "A+": 98, A: 95, "A-": 91.5, "B+": 88.5, B: 85, "B-": 81.5, "C+": 78.5, C: 75, "C-": 71.5, "D+": 68.5, D: 65, "D-": 61.5, F: 50 };

export type GradeInput = {
  id: string;
  name: string;
  pointsPossible: number | null;
  score: number | null;
  grade: string | null;
  excused: boolean;
  /** When it came back (graded) or was due, for trends. */
  at: string | null;
  missing: boolean;
};

export type Standing =
  | { kind: "percent"; pct: number; letter: string; source: "canvas" | "weighted" | "points" | "letters"; count: number }
  | { kind: "completion"; done: number; total: number }
  | { kind: "none" };

const COMPLETE = new Set(["complete", "pass", "credit", "satisfactory", "yes"]);
const INCOMPLETE = new Set(["incomplete", "fail", "no credit", "unsatisfactory", "no"]);

/**
 * The class's grade, from the best source there is:
 * 1. Canvas's own current score.
 * 2. Docket's maths with the teacher's categories and weights (token connections).
 * 3. Points earned over points scored.
 * 4. Letter grades on single assignments.
 * 5. Complete/incomplete counts, for classes graded that way.
 */
export function classStanding(input: { currentScore: number | null; currentGrade?: string | null; items: GradeInput[]; model?: { weighted: boolean; groups: GradeGroup[] } | null }): Standing {
  const { currentScore, items, model } = input;
  const counted = items.filter((i) => !i.excused);
  const scored = counted.filter((i) => i.score != null && (i.pointsPossible ?? 0) > 0);
  if (currentScore != null) return { kind: "percent", pct: round(currentScore), letter: input.currentGrade && /^[A-F][+-]?$/.test(input.currentGrade) ? input.currentGrade : letterFor(currentScore), source: "canvas", count: scored.length };
  if (model && model.groups.length) {
    const p = classPercent(model.groups, model.weighted);
    if (p != null) return { kind: "percent", pct: round(p), letter: letterFor(p), source: "weighted", count: model.groups.reduce((n, g) => n + g.items.filter((i) => i.score != null && i.points && !i.excused && !i.omit).length, 0) };
  }
  if (scored.length) {
    const earned = scored.reduce((n, i) => n + (i.score ?? 0), 0);
    const possible = scored.reduce((n, i) => n + (i.pointsPossible ?? 0), 0);
    const p = (earned / possible) * 100;
    return { kind: "percent", pct: round(p), letter: letterFor(p), source: "points", count: scored.length };
  }
  const lettered = counted.map((i) => LETTER_PCT[(i.grade ?? "").trim().toUpperCase()]).filter((x): x is number => x != null);
  if (lettered.length) {
    const p = lettered.reduce((n, x) => n + x, 0) / lettered.length;
    return { kind: "percent", pct: round(p), letter: letterFor(p), source: "letters", count: lettered.length };
  }
  const marks = counted.map((i) => (i.grade ?? "").trim().toLowerCase()).filter((g) => COMPLETE.has(g) || INCOMPLETE.has(g));
  if (marks.length) return { kind: "completion", done: marks.filter((g) => COMPLETE.has(g)).length, total: marks.length };
  return { kind: "none" };
}

/** Recent form: the average of the last three graded items against the
 * class average before them, in percentage points. Null with under 4 grades. */
export function recentTrend(items: GradeInput[]): { delta: number; recent: number; before: number } | null {
  const graded = items
    .filter((i) => !i.excused && i.score != null && (i.pointsPossible ?? 0) > 0 && i.at)
    .sort((a, b) => a.at!.localeCompare(b.at!));
  if (graded.length < 4) return null;
  const pctOf = (xs: GradeInput[]) => (xs.reduce((n, i) => n + i.score!, 0) / xs.reduce((n, i) => n + i.pointsPossible!, 0)) * 100;
  const last = graded.slice(-3);
  const before = graded.slice(0, -3);
  const r = pctOf(last);
  const b = pctOf(before);
  return { delta: round(r - b), recent: round(r), before: round(b) };
}

/** How far the grade is from the next letter up, and how much room it has
 * before dropping a letter (both in percentage points). */
export function letterEdges(pct: number): { up: { letter: string; by: number } | null; cushion: { letter: string; by: number } | null } {
  const idx = LETTERS.findIndex(([floor]) => pct >= floor);
  const above = idx > 0 ? LETTERS[idx - 1] : null;
  const floor = LETTERS[idx];
  const below = LETTERS[idx + 1];
  return {
    up: above ? { letter: above[1], by: round(above[0] - pct) } : null,
    cushion: floor && below && floor[0] > 0 ? { letter: below[1], by: round(pct - floor[0]) } : null,
  };
}

/** What missing work costs: the class with it at zero (`now`) against it
 * turned in at the student's usual percent (`after`). A missing item Canvas
 * already scored 0 counts as missing, not as a real grade. Points maths. */
export function catchUpGain(items: GradeInput[]): { gain: number; count: number; after: number; now: number; scored: number } | null {
  const counted = items.filter((i) => !i.excused && (i.pointsPossible ?? 0) > 0);
  const isMissing = (i: GradeInput) => i.missing && (i.score == null || i.score === 0);
  const scored = counted.filter((i) => i.score != null && !isMissing(i));
  const missing = counted.filter(isMissing);
  if (!scored.length || !missing.length) return null;
  const earned = scored.reduce((n, i) => n + i.score!, 0);
  const possible = scored.reduce((n, i) => n + i.pointsPossible!, 0);
  const avg = earned / possible;
  const missPts = missing.reduce((n, i) => n + i.pointsPossible!, 0);
  const now = (earned / (possible + missPts)) * 100;
  const after = ((earned + missPts * avg) / (possible + missPts)) * 100;
  return { gain: round(after - now), count: missing.length, after: round(after), now: round(now), scored: scored.length };
}

export type InsightTone = "good" | "warn" | "info";
export type Insight = { id: string; courseId: string; tone: InsightTone; title: string; detail: string; weight: number; action?: "missing" | "open" };

/** The few things worth knowing, most useful first. Never more than `max`. */
export function gradeInsights(classes: { id: string; name: string; standing: Standing; items: GradeInput[] }[], max = 4): Insight[] {
  const out: Insight[] = [];
  for (const c of classes) {
    const gain = catchUpGain(c.items);
    if (gain && gain.gain >= 1) {
      const work = gain.count === 1 ? "1 missing assignment" : `${gain.count} missing assignments`;
      // Points maths only speaks for the class when it lands near the real
      // grade; with heavy category weights it doesn't, so give no numbers.
      const pct = c.standing.kind === "percent" ? c.standing.pct : null;
      const trusted = gain.scored >= 3 && (pct == null || Math.abs(pct - gain.after) <= 6);
      out.push({
        id: `catch:${c.id}`, courseId: c.id, tone: "warn", action: "missing", weight: 50 + Math.min(30, gain.gain),
        title: trusted ? `${work} could cost ${c.name} about ${fmt(gain.gain)} points` : `${c.name} has ${work}`,
        detail: trusted ? `At zero you'd be near ${fmt(gain.now)}%. Turned in at your usual level, near ${fmt(gain.after)}%.` : "Missing work usually counts as a zero by the end of the term. Turning it in is the biggest win here.",
      });
    }
    if (c.standing.kind !== "percent") continue;
    const { pct } = c.standing;
    const edges = letterEdges(pct);
    if (edges.up && edges.up.by <= 1.5) {
      out.push({ id: `up:${c.id}`, courseId: c.id, tone: "good", action: "open", weight: 40 - edges.up.by, title: `${fmt(edges.up.by)} points from ${article(edges.up.letter)} ${edges.up.letter} in ${c.name}`, detail: `You're at ${fmt(pct)}%. One strong grade on the next assignment usually covers that.` });
    } else if (edges.cushion && edges.cushion.by < 1) {
      out.push({ id: `edge:${c.id}`, courseId: c.id, tone: "warn", action: "open", weight: 35 - edges.cushion.by, title: `${c.name} is ${fmt(edges.cushion.by)} points above ${article(edges.cushion.letter)} ${edges.cushion.letter}`, detail: `You're at ${fmt(pct)}%, right on the line. A weak grade next would drop the letter.` });
    }
    const t = recentTrend(c.items);
    if (t && t.delta <= -4) {
      out.push({ id: `down:${c.id}`, courseId: c.id, tone: "warn", action: "open", weight: 30 + Math.min(10, -t.delta), title: `${c.name} has slipped lately`, detail: `Your last 3 grades average ${fmt(t.recent)}%, down from ${fmt(t.before)}% before.` });
    } else if (t && t.delta >= 4) {
      out.push({ id: `upt:${c.id}`, courseId: c.id, tone: "good", action: "open", weight: 20 + Math.min(10, t.delta), title: `${c.name} is on the way up`, detail: `Your last 3 grades average ${fmt(t.recent)}%, up from ${fmt(t.before)}% before.` });
    }
  }
  // One note per class at most, so a single class can't fill the card.
  const seen = new Set<string>();
  return out
    .sort((a, b) => b.weight - a.weight)
    .filter((i) => (seen.has(i.courseId) ? false : (seen.add(i.courseId), true)))
    .slice(0, max);
}

/** Plain words for where a Docket-made number came from. */
export function standingSource(s: Standing): string | null {
  if (s.kind === "completion") return "Graded complete or incomplete";
  if (s.kind !== "percent") return null;
  if (s.source === "canvas") return null;
  if (s.source === "weighted") return `Docket's math with your teacher's weights · ${s.count} grade${s.count === 1 ? "" : "s"}`;
  if (s.source === "letters") return `Average of ${s.count} letter grade${s.count === 1 ? "" : "s"}`;
  return `Docket's math from ${s.count} scored assignment${s.count === 1 ? "" : "s"}`;
}

const article = (letter: string) => (/^[AEF]/.test(letter) ? "an" : "a");
const round = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
