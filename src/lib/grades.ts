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

/** The score (in points) a hypothetical new item in `groupId` would need for
 * the class to land on `target` percent. Below 0 means the target is already
 * safe; above `points` means it can't be reached with that item alone. */
export function neededOnFinal(groups: GradeGroup[], weighted: boolean, target: number, groupId: string | null, points: number): number | null {
  if (!(points > 0)) return null;
  const withItem = (score: number): GradeGroup[] => {
    const probe = { id: "__final", points, score };
    if (!weighted || !groupId || !groups.some((g) => g.id === groupId)) {
      return [...groups, { id: "__final_group", name: "Final", weight: 0, items: [probe] }];
    }
    return groups.map((g) => (g.id === groupId ? { ...g, items: [...g.items, probe] } : g));
  };
  const lo = classPercent(withItem(0), weighted);
  const hi = classPercent(withItem(points), weighted);
  if (lo == null || hi == null || hi - lo < 1e-9) return null;
  return (points * (target - lo)) / (hi - lo);
}

/** A 4.0 scale value for a percent (the usual US high-school table). */
export function gpaPoints(percent: number): number {
  if (percent >= 93) return 4;
  if (percent >= 90) return 3.7;
  if (percent >= 87) return 3.3;
  if (percent >= 83) return 3;
  if (percent >= 80) return 2.7;
  if (percent >= 77) return 2.3;
  if (percent >= 73) return 2;
  if (percent >= 70) return 1.7;
  if (percent >= 67) return 1.3;
  if (percent >= 60) return 1;
  return 0;
}

/** The class percent after each graded item, in date order (for a trend). */
export function runningPercents(items: { at: string; score: number; possible: number }[]): { at: string; pct: number }[] {
  let earned = 0;
  let possible = 0;
  return [...items]
    .filter((i) => i.possible > 0)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((i) => {
      earned += i.score;
      possible += i.possible;
      return { at: i.at, pct: (earned / possible) * 100 };
    });
}

/** How much one item controls the class grade: the class percent with full
 * marks on it minus the class percent with a zero (percentage points).
 * Null when the item isn't counted or nothing is graded yet. */
export function itemSwing(groups: GradeGroup[], weighted: boolean, id: string): number | null {
  const item = groups.flatMap((g) => g.items).find((i) => i.id === id);
  if (!item || !item.points || item.excused || item.omit) return null;
  const hi = classPercent(groups, weighted, { [id]: item.points });
  const lo = classPercent(groups, weighted, { [id]: 0 });
  if (hi == null || lo == null) return null;
  return hi - lo;
}
