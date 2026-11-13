/**
 * Where a class grade is headed, from the student's own scores. Plain math,
 * no AI and no Canvas calls, so it's instant and free:
 *
 * - "now": the grade from what's been scored (Canvas's current score when it
 *   has one, else points earned / points scored).
 * - "likely": every assignment still open or waiting for a grade is assumed
 *   to land at the student's own average so far. Rubric-only scores count
 *   toward that average when we know them.
 * - "ifMissingStays": missing work counted as a zero, the way most teachers'
 *   final grades treat it.
 * - "ifCaughtUp": missing work turned in at their usual average.
 *
 * Canvas weights assignment groups differently per class, and we don't have
 * the weights here, so this is points-based. It says so in the UI.
 */

export type ProjectionInput = {
  currentScore: number | null;
  assignments: {
    pointsPossible: number | null;
    score: number | null;
    excused: boolean;
    /** Missing or past due and not turned in. */
    missing: boolean;
    /** Turned in, no score yet. */
    pending: boolean;
    /** Not due yet. */
    upcoming: boolean;
    /** A rubric percentage (0 to 1) for work scored only with a rubric. */
    rubricPct?: number | null;
  }[];
};

export type Projection = {
  now: number | null;
  average: number | null;
  likely: number | null;
  ifMissingStays: number | null;
  ifCaughtUp: number | null;
  scoredCount: number;
  missingCount: number;
  pendingCount: number;
  upcomingCount: number;
  /** How sure the estimate is: more scored work, more sure. */
  confidence: "low" | "medium" | "high";
};

const pct = (earned: number, possible: number) => (possible > 0 ? (earned / possible) * 100 : null);

export function projectGrade({ currentScore, assignments }: ProjectionInput): Projection {
  const counted = assignments.filter((a) => !a.excused && (a.pointsPossible ?? 0) > 0);
  const scored = counted.filter((a) => a.score != null);
  const earned = scored.reduce((n, a) => n + (a.score ?? 0), 0);
  const possible = scored.reduce((n, a) => n + (a.pointsPossible ?? 0), 0);
  const rubric = assignments.filter((a) => a.rubricPct != null && a.score == null).map((a) => a.rubricPct! * 100);
  const pointsAverage = pct(earned, possible);
  // The student's own average: their scored points, nudged by rubric-only work.
  const average =
    pointsAverage == null && rubric.length === 0
      ? currentScore
      : rubric.length === 0
        ? pointsAverage
        : ((pointsAverage ?? rubric.reduce((n, x) => n + x, 0) / rubric.length) * Math.max(1, scored.length) + rubric.reduce((n, x) => n + x, 0)) / (Math.max(1, scored.length) + rubric.length);
  const now = currentScore ?? pointsAverage;

  const missing = counted.filter((a) => a.missing && a.score == null);
  const pending = counted.filter((a) => a.pending && a.score == null && !a.missing);
  const upcoming = counted.filter((a) => a.upcoming && a.score == null && !a.missing && !a.pending);
  const avgFrac = (average ?? 0) / 100;

  const withAll = (missingAs: "zero" | "average") => {
    if (average == null || possible === 0) return now;
    let e = earned;
    let p = possible;
    for (const a of [...pending, ...upcoming]) {
      e += (a.pointsPossible ?? 0) * avgFrac;
      p += a.pointsPossible ?? 0;
    }
    for (const a of missing) {
      e += missingAs === "zero" ? 0 : (a.pointsPossible ?? 0) * avgFrac;
      p += a.pointsPossible ?? 0;
    }
    return pct(e, p);
  };

  const likely = withAll(missing.length ? "zero" : "average");
  const ifMissingStays = missing.length ? withAll("zero") : null;
  const ifCaughtUp = missing.length ? withAll("average") : null;
  const confidence = scored.length >= 8 ? "high" : scored.length >= 3 ? "medium" : "low";

  return {
    now: now == null ? null : round(now),
    average: average == null ? null : round(average),
    likely: likely == null ? null : round(likely),
    ifMissingStays: ifMissingStays == null ? null : round(ifMissingStays),
    ifCaughtUp: ifCaughtUp == null ? null : round(ifCaughtUp),
    scoredCount: scored.length,
    missingCount: missing.length,
    pendingCount: pending.length,
    upcomingCount: upcoming.length,
    confidence,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;
