import { levelFor, type XpEvent } from "@/lib/rewards/engine";
import { SHOP, forSale, type ShopItem } from "@/lib/rewards/catalog";

/*
 * Level gifts (Rewards 3). Every level you reach from now on comes with a
 * gift, and you pick one of two: some gems, or a piece for your Style. This
 * replaces the Docket Pass, the daily chest and the mystery box with one
 * thing that's easy to understand.
 *
 * Levels you'd already reached before Rewards 3 don't pay out (that would
 * flood everyone with gems on day one), apart from one welcome gift.
 * Nothing new is stored but the levels you've claimed, in prefs.gifts.
 */

/** The day Rewards 3 starts. Levels reached before it don't pay. */
export const GIFTS_FROM = "2026-11-29";

/** The gems choice for a level. */
export const giftGems = (level: number) => Math.min(400, 60 + level * 15);

/** The level you'd reached before Rewards 3 (badge XP is always dated
 * today, so it never counts here and the line never moves). */
export function startLevel(events: XpEvent[]): number {
  const xp = events.filter((e) => e.day < GIFTS_FROM && e.kind !== "badge").reduce((n, e) => n + e.xp, 0);
  return levelFor(xp);
}

/** Levels with a gift waiting: the welcome gift (your level when Rewards 3
 * began) and every level after it, minus the ones you've claimed. */
export function giftsWaiting(events: XpEvent[], level: number, claimed: number[]): number[] {
  const from = startLevel(events);
  const out: number[] = [];
  for (let l = Math.max(2, from); l <= level; l++) if (!claimed.includes(l)) out.push(l);
  return out;
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Pieces a gift can be: things you'd otherwise buy for 300 or 800. */
const GIFTABLE = () => SHOP.filter((i) => forSale(i) && (i.price === 300 || i.price === 800) && i.kind !== "freeze" && !i.holiday && !i.event && !i.pass && !i.guideOnly && !i.giftOnly && !i.referral);

/** The piece offered for a level: stable for that level, never one you own.
 * Returns a short list so a piece bought in the meantime doesn't break it;
 * the first is the one shown. */
export function giftPieces(userId: string, level: number, owned: string[]): ShopItem[] {
  const have = new Set(owned);
  return GIFTABLE()
    .filter((i) => !have.has(i.id))
    .map((i) => ({ i, h: hash(`${userId}:${level}:${i.id}`) }))
    .sort((a, b) => a.h - b.h)
    .slice(0, 3)
    .map((x) => x.i);
}
