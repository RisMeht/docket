/*
 * The daily chest (pure: the shop, the server and the tests share it).
 * Finish one thing today and a chest opens. Your streak decides the chest:
 * wood, silver (3+ days) or gold (7+ days). Most chests give gems; some give
 * an avatar piece you don't own yet. Decided by your id and the day, so
 * opening it twice can never roll again.
 */

export type ChestTier = "wood" | "silver" | "gold";
export const CHEST: Record<ChestTier, { name: string; min: number; max: number; itemChance: number; color: string }> = {
  wood: { name: "Wooden chest", min: 10, max: 30, itemChance: 0.08, color: "#b7793f" },
  silver: { name: "Silver chest", min: 20, max: 50, itemChance: 0.15, color: "#94a3b8" },
  gold: { name: "Gold chest", min: 40, max: 90, itemChance: 0.25, color: "#f5b301" },
};

export const chestTier = (streak: number): ChestTier => (streak >= 7 ? "gold" : streak >= 3 ? "silver" : "wood");

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
const roll = (s: string) => hash(s) / 4294967296;

/** What today's chest gives. `pool` is what it may give as a piece (things
 * you don't own yet); empty means gems only. */
export function chestPrize(userId: string, day: string, tier: ChestTier, pool: string[]): { gems: number; item: string | null } {
  const t = CHEST[tier];
  if (pool.length && roll(`${userId}:${day}:item`) < t.itemChance) {
    const sorted = [...pool].sort();
    return { gems: 0, item: sorted[hash(`${userId}:${day}:pick`) % sorted.length] };
  }
  const gems = t.min + Math.floor(roll(`${userId}:${day}:gems`) * (t.max - t.min + 1));
  return { gems: Math.round(gems / 5) * 5, item: null };
}

/** Can today's chest be opened? */
export function chestState(todayDone: number, today: string, last: { day: string } | null | undefined): "ready" | "locked" | "opened" {
  if (last?.day === today) return "opened";
  return todayDone > 0 ? "ready" : "locked";
}
