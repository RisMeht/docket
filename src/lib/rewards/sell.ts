import type { ShopItem } from "@/lib/rewards/catalog";

/*
 * Selling a piece back. You get some of its price back, more the sooner you
 * change your mind: 80% in the first two days, then 60% falling to 25% over
 * two months. Pieces bought before Docket kept purchase dates sell for 25%.
 * Only plain Shop pieces sell: nothing earned, gifted by Docket, numbered,
 * from a drop or the Pass, and no freezes, boosts, perks, themes or companions.
 */

export const SELL_FULL_DAYS = 2;
export const SELL_FLOOR_DAYS = 60;

const NO_SELL_KINDS = new Set(["freeze", "boost", "mystery", "perk", "pet", "theme"]);

export function sellable(item: ShopItem): boolean {
  return item.price > 0 && !NO_SELL_KINDS.has(item.kind) && !item.supply && !item.drop && !item.pass && !item.guideOnly && !item.giftOnly && !item.referral && !item.badge && !item.setReward && !item.holiday;
}

/** Share of the price you get back, from 0.8 down to 0.25. */
export function sellShare(boughtAt: string | null | undefined, now = Date.now()): number {
  const at = boughtAt ? Date.parse(boughtAt) : NaN;
  if (!Number.isFinite(at)) return 0.25;
  const days = Math.max(0, (now - at) / 86_400_000);
  if (days <= SELL_FULL_DAYS) return 0.8;
  const t = Math.min(1, (days - SELL_FULL_DAYS) / (SELL_FLOOR_DAYS - SELL_FULL_DAYS));
  return 0.6 - 0.35 * t;
}

/** Gems back for a piece, rounded down to 5. */
export function sellValue(item: ShopItem, boughtAt: string | null | undefined, now = Date.now()): number {
  if (!sellable(item)) return 0;
  return Math.max(5, Math.floor((item.price * sellShare(boughtAt, now)) / 5) * 5);
}
