/*
 * Docket's grade estimate, from evidence only: learning-outcome scores
 * (standards-based classes) or rubric scores. Missing work, points and
 * upcoming work are not used. The AI only writes the reasons. Pure, tested.
 */
export type Outcome = { title: string; score: number; possible: number | null; mastery: number | null };
export type Rubric = { name: string; points: number; possible: number };
export type Estimate = { pct: number; letter: string; basis: "outcomes" | "rubrics"; count: number; agrees: boolean | null; best: string[]; weakest: string[] };

const letter = (p: number) => (p >= 93 ? "A" : p >= 90 ? "A-" : p >= 87 ? "B+" : p >= 83 ? "B" : p >= 80 ? "B-" : p >= 77 ? "C+" : p >= 73 ? "C" : p >= 70 ? "C-" : p >= 67 ? "D+" : p >= 60 ? "D" : "F");
/** Standards scales (mastery on a 4 point scale): 3.5+ is an A, 3 a B, 2.5 a C, 2 a D. */
const outcomeLetter = (ratio: number) => (ratio >= 0.875 ? "A" : ratio >= 0.75 ? "B" : ratio >= 0.625 ? "C" : ratio >= 0.5 ? "D" : "F");

/** Null when there's no outcome or rubric evidence. `canvas` is the real
 * current grade, if Canvas has one: an estimate more than 15 points away is
 * marked as not agreeing (and isn't shown on Grades). */
export function estimateGrade(outcomes: Outcome[], rubrics: Rubric[], canvas: number | null): Estimate | null {
  const scored = outcomes.filter((o) => o.possible && o.possible > 0);
  const agree = (p: number) => (canvas == null ? null : Math.abs(p - canvas) <= 15);
  if (scored.length) {
    const ratio = scored.reduce((n, o) => n + Math.min(1, o.score / o.possible!), 0) / scored.length;
    const pct = Math.round(ratio * 1000) / 10;
    const by = [...scored].sort((a, b) => b.score / b.possible! - a.score / a.possible!);
    return { pct, letter: outcomeLetter(ratio), basis: "outcomes", count: scored.length, agrees: agree(pct), best: by.slice(0, 2).map((o) => o.title), weakest: by.filter((o) => o.mastery == null || o.score < o.mastery).slice(-2).map((o) => o.title) };
  }
  const rated = rubrics.filter((r) => r.possible > 0);
  if (!rated.length) return null;
  const pct = Math.round((rated.reduce((n, r) => n + Math.min(1, r.points / r.possible), 0) / rated.length) * 1000) / 10;
  const by = [...rated].sort((a, b) => b.points / b.possible - a.points / a.possible);
  return { pct, letter: letter(pct), basis: "rubrics", count: rated.length, agrees: agree(pct), best: by.slice(0, 2).map((r) => r.name), weakest: by.filter((r) => r.points / r.possible < 0.85).slice(-2).map((r) => r.name) };
}
