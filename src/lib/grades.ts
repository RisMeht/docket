/**
 * Class grade maths for the what-if calculator. Mirrors how Canvas
 * computes a current grade: within each category, earned points over
 * possible points of graded (not excused) work; across categories either
 * the weighted average of categories that have graded work (weights
 * renormalised) or, unweighted, total earned over total possible.
 * Drop-lowest rules aren't applied, so results are a close estimate.
 */

export type GradeItem = { id: string; name?: string; points: number | null; score: number | null; excused?: boolean; omit?: boolean };
export type GradeGroup = { id: string; name: string; weight: number | null; items: GradeItem[] };

/** Percent (0-100), or null when nothing is graded. `whatIf` overrides
 * scores by item id (a number; null clears a score). */
export function classPercent(groups: GradeGroup[], weighted: boolean, whatIf: Record<string, number | null> = {}): number | null {
  const sums = groups.map((g) => {
    let earned = 0;
    let possible = 0;
    for (const it of g.items) {
      if (it.excused || it.omit || !it.points) continue;
      const score = it.id in whatIf ? whatIf[it.id] : it.score;
      if (score == null) continue;
      earned += score;
      possible += it.points;
    }
    return { weight: g.weight ?? 0, earned, possible };
  });
  if (weighted) {
    const used = sums.filter((s) => s.possible > 0 && s.weight > 0);
    const total = used.reduce((n, s) => n + s.weight, 0);
    if (!total) return null;
    return used.reduce((n, s) => n + (s.earned / s.possible) * s.weight, 0) / total * 100;
  }
  const earned = sums.reduce((n, s) => n + s.earned, 0);
  const possible = sums.reduce((n, s) => n + s.possible, 0);
  return possible ? (earned / possible) * 100 : null;
}
