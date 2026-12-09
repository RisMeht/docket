import { ALL_TIERS, LEAGUES, LEAGUE_V2_WEEK, leagueMoves, leagueZones } from "@/lib/rewards/engine";

/** Up to this many students share one group. It is high on purpose: everyone
 * in a league should be able to see everyone else in it. */
export const GROUP_SIZE = 100;
/** League v2 (weeks from LEAGUE_V2_WEEK): about 20 a group, formed from
 * students of similar activity, so the race is close and the zones mean
 * something. */
export const GROUP_SIZE_V2 = 20;
export const groupSizeFor = (week: string) => (week >= LEAGUE_V2_WEEK ? GROUP_SIZE_V2 : GROUP_SIZE);

/** First name and last initial, nothing more. */
export const displayName = (full: string | null) => {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Student";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

export type Prize = { gems: number; items: string[]; freezes: number };
export type LastWeek = { tier: number; rank: number; size: number; result: "promoted" | "stayed" | "demoted"; xp: number; prize?: Prize | null };

/* ---------------------------------------------------------------- the ladder
   The owner picks which leagues are in use (fewer leagues when there are
   fewer students, so there's still real competition). Diamond is always on
   and always the top. Tiers keep their real ids (Bronze 0 ... Diamond 9);
   moving up or down skips the ones that are off. */
export const DIAMOND = LEAGUES.length - 1;

/** The leagues in use, lowest first, always ending in Diamond. */
export function ladderFrom(tiers: number[] | null | undefined): number[] {
  const set = new Set((tiers ?? ALL_TIERS).filter((t) => Number.isInteger(t) && t >= 0 && t < LEAGUES.length));
  set.add(DIAMOND);
  return [...set].sort((a, b) => a - b);
}
/** The league in use at or below this one (or the lowest in use). */
export function snapTier(tier: number, ladder: number[]): number {
  let best = ladder[0];
  for (const t of ladder) if (t <= tier) best = t;
  return best;
}
export function stepUp(tier: number, ladder: number[]): number {
  const at = snapTier(tier, ladder);
  return ladder[Math.min(ladder.length - 1, ladder.indexOf(at) + 1)];
}
export function stepDown(tier: number, ladder: number[]): number {
  const at = snapTier(tier, ladder);
  return ladder[Math.max(0, ladder.indexOf(at) - 1)];
}

/* ---------------------------------------------------------------- prizes
   Top three each week win gems, more the higher the league. Diamond is the
   prize everyone is chasing: first place there gets a lot of gems, the
   Diamond champion title, the Royal crown frame and two streak freezes. */
export function prizeFor(tier: number, rank: number, ladder: number[]): Prize | null {
  if (rank < 1 || rank > 3) return null;
  const at = snapTier(tier, ladder);
  if (at === DIAMOND) {
    return [
      { gems: 500, items: ["title-diamond", "frame-crown"], freezes: 2 },
      { gems: 250, items: [], freezes: 1 },
      { gems: 150, items: [], freezes: 0 },
    ][rank - 1];
  }
  // Below Diamond: grows with how high the league sits on the ladder.
  const step = ladder.indexOf(at); // 0 for the lowest league in use
  const base = [100, 60, 30][rank - 1];
  return { gems: Math.round((base * (1 + step * 0.5)) / 5) * 5, items: [], freezes: 0 };
}

/** How a finished week moves one student: the tier they start next week in,
 * and how to describe last week. `group` is last week's group, best first. */
export function settleWeek(prev: { tier: number; xp: number; week?: string }, group: { userId: string; xp?: number }[], userId: string, ladder: number[] = ALL_TIERS): { tier: number; last: LastWeek } {
  const from = snapTier(prev.tier, ladder);
  if (prev.week && prev.week >= LEAGUE_V2_WEEK) {
    // v2: shared ranks for ties, and zones decide who moves (leagueZones).
    const { up, down } = leagueMoves(group.length, from, ladder, prev.week);
    const z = leagueZones(group.map((g) => ({ userId: g.userId, xp: g.userId === userId ? prev.xp : g.xp ?? 0 })), up, down).get(userId);
    const rank = z?.rank ?? 0;
    let tier = from;
    let result: LastWeek["result"] = "stayed";
    if (z?.zone === "up") {
      tier = stepUp(from, ladder);
      result = tier > from ? "promoted" : "stayed";
    } else if (z?.zone === "down") {
      tier = stepDown(from, ladder);
      result = tier < from ? "demoted" : "stayed";
    }
    const prize = prev.xp > 0 && rank > 0 ? prizeFor(from, rank, ladder) : null;
    return { tier, last: { tier: prev.tier, rank, size: group.length, result, xp: prev.xp, prize } };
  }
  const rank = group.findIndex((r) => r.userId === userId) + 1;
  const { up, down } = leagueMoves(group.length, from, ladder);
  let tier = from;
  let result: LastWeek["result"] = "stayed";
  if (rank > 0 && prev.xp > 0 && rank <= up) {
    tier = stepUp(from, ladder);
    result = tier > from ? "promoted" : "stayed";
  } else if (rank > 0 && down > 0 && rank > group.length - down) {
    tier = stepDown(from, ladder);
    result = tier < from ? "demoted" : "stayed";
  }
  const prize = prev.xp > 0 ? prizeFor(from, rank, ladder) : null;
  return { tier, last: { tier: prev.tier, rank, size: group.length, result, xp: prev.xp, prize } };
}

/** The first group in this tier with room, or a new one. `sizes` maps
 * "tier|group" to how many are in it, and is updated so a whole batch of
 * students can be placed from one read. */
export function chooseGroup(sizes: Map<string, number>, tier: number, cap = GROUP_SIZE): number {
  let open = -1;
  let top = -1;
  for (const [key, n] of sizes) {
    const [t, g] = key.split("|").map(Number);
    if (t !== tier) continue;
    top = Math.max(top, g);
    if (n < cap && (open === -1 || g < open)) open = g;
  }
  const grp = open !== -1 ? open : top + 1;
  const key = `${tier}|${grp}`;
  sizes.set(key, (sizes.get(key) ?? 0) + 1);
  return grp;
}

/** Most active first (last week's league XP), ties by id so every server
 * places a batch the same way. Placing in this order fills each tier's
 * groups with students of similar activity. */
export function sortForGrouping<T extends { id: string }>(students: T[], lastXp: Map<string, number>): T[] {
  return [...students].sort((a, b) => (lastXp.get(b.id) ?? 0) - (lastXp.get(a.id) ?? 0) || a.id.localeCompare(b.id));
}
