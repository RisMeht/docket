/*
 * The Docket Pass: a season-long track. Every XP you earn in the season
 * moves you up a tier. The free lane pays every few tiers; the premium lane
 * (bought once with gems) pays on every tier, gives back more gems than it
 * costs if you finish it, and has pieces you can't get anywhere else.
 * Guides start a few tiers up. Pure and safe on the client; the server
 * re-checks every claim against the student's real XP.
 */
import type { XpEvent } from "@/lib/rewards/engine";
import type { GuideTier } from "@/lib/guide-tiers";

export type PassReward = { gems?: number; item?: string; freezes?: number };
export type PassTier = { n: number; free: PassReward | null; paid: PassReward };
export type Season = { id: string; name: string; starts: string; ends: string; xpPerTier: number; price: number; tiers: PassTier[] };

const TIERS = 30;
/** Free lane: something every third tier. */
const FREE: Record<number, PassReward> = {
  1: { gems: 40 }, 3: { gems: 50 }, 6: { freezes: 1 }, 9: { gems: 75 }, 12: { item: "title-winterpass" }, 15: { gems: 100 },
  18: { freezes: 1 }, 21: { gems: 120 }, 24: { gems: 150 }, 27: { freezes: 1 }, 30: { gems: 250 },
};
/** Premium lane: every tier. Pieces on the big ones, gems between. */
const PAID_ITEMS: Record<number, string> = { 5: "banner-frostline", 10: "name-frost", 15: "pet-frostfox", 25: "name-aurora", 28: "banner-solstice", 30: "title-seasonlegend" };

function paid(n: number): PassReward {
  if (PAID_ITEMS[n]) return { item: PAID_ITEMS[n] };
  if (n === 20) return { gems: 200, freezes: 1 };
  return { gems: n % 4 === 0 ? 80 : 40 };
}

export const SEASON: Season = {
  id: "winter-26",
  name: "Winter '26",
  starts: "2026-11-16",
  ends: "2027-02-02",
  xpPerTier: 150,
  price: 1000,
  tiers: Array.from({ length: TIERS }, (_, i) => ({ n: i + 1, free: FREE[i + 1] ?? null, paid: paid(i + 1) })),
};

/** Tiers Guides start with. */
export const GUIDE_HEAD_START: Record<GuideTier, number> = { rising: 1, guide: 2, og: 3 };

/** XP earned inside the season (awards and the welcome gift don't count). */
export function seasonXp(events: XpEvent[], season: Season = SEASON): number {
  let n = 0;
  for (const e of events) if (e.kind !== "badge" && e.kind !== "gift" && e.day >= season.starts && e.day < season.ends) n += e.xp;
  return n;
}

export function passState(events: XpEvent[], guide: GuideTier | null, season: Season = SEASON) {
  const xp = seasonXp(events, season);
  const head = guide ? GUIDE_HEAD_START[guide] : 0;
  const tier = Math.min(season.tiers.length, Math.floor(xp / season.xpPerTier) + head);
  const into = tier >= season.tiers.length ? 1 : (xp % season.xpPerTier) / season.xpPerTier;
  return { xp, tier, into, head, toNext: tier >= season.tiers.length ? 0 : season.xpPerTier - (xp % season.xpPerTier) };
}

export const seasonLive = (day: string, season: Season = SEASON) => day >= season.starts && day < season.ends;

/** Everything the premium lane pays in gems over the season. */
export const premiumGems = (season: Season = SEASON) => season.tiers.reduce((n, t) => n + (t.paid.gems ?? 0), 0);
