import { LEAGUES, leagueMoves } from "@/lib/rewards/engine";

/** Up to this many students share one group. It is high on purpose: everyone
 * in a league should be able to see everyone else in it. */
export const GROUP_SIZE = 100;

/** First name and last initial, nothing more. */
export const displayName = (full: string | null) => {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Student";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

export type LastWeek = { tier: number; rank: number; size: number; result: "promoted" | "stayed" | "demoted"; xp: number };

/** How a finished week moves one student: the tier they start next week in,
 * and how to describe last week. `group` is last week's group, best first. */
export function settleWeek(prev: { tier: number; xp: number }, group: { userId: string }[], userId: string): { tier: number; last: LastWeek } {
  const rank = group.findIndex((r) => r.userId === userId) + 1;
  const { up, down } = leagueMoves(group.length, prev.tier);
  let tier = prev.tier;
  let result: LastWeek["result"] = "stayed";
  if (rank > 0 && prev.xp > 0 && rank <= up) {
    tier = Math.min(LEAGUES.length - 1, tier + 1);
    result = tier > prev.tier ? "promoted" : "stayed";
  } else if (rank > 0 && down > 0 && rank > group.length - down) {
    tier = Math.max(0, tier - 1);
    result = tier < prev.tier ? "demoted" : "stayed";
  }
  return { tier, last: { tier: prev.tier, rank, size: group.length, result, xp: prev.xp } };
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
