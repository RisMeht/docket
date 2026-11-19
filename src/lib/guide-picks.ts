import { OG_SEATS, type GuideTier } from "@/lib/guide-tiers";

/*
 * Who Docket recommends for each Guide tier. Pure, so it's tested.
 *
 * - Rising: joined in the last 30 days, used Docket on at least half of
 *   those days (4+ days), and still around in the last two weeks.
 * - Guide: here 3+ weeks, 12+ active days, and active lately. Rising Guides
 *   who get there show up too, ready to move up.
 * - OG: Guides who've been here 45+ days with 30+ active days and use it
 *   most days lately. Only while one of the 3 seats is open.
 */

export type PickInput = {
  id: string;
  joined: Date;
  /** Days they've opened Docket, ever. */
  days: number;
  /** Days they've opened Docket in the last 14. */
  recent: number;
  minutes: number;
  opens: number;
  tier: GuideTier | null;
};

export type Pick = { id: string; score: number; reason: string };

const DAY = 86_400_000;
const loyalty = (u: PickInput) => u.days * 3 + u.recent * 4 + u.minutes / 20 + u.opens / 5;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function guidePicks(users: PickInput[], ogTaken: number, now = new Date(), limit = 8): Record<GuideTier, Pick[]> & { ogOpen: number } {
  const age = (u: PickInput) => Math.max(1, Math.ceil((now.getTime() - u.joined.getTime()) / DAY));
  const top = (xs: Pick[]) => xs.sort((a, b) => b.score - a.score).slice(0, limit);

  const rising = top(
    users
      .filter((u) => !u.tier && age(u) <= 30 && u.days >= 4 && u.days / age(u) >= 0.5 && u.recent >= 3)
      .map((u) => ({ id: u.id, score: (u.days / age(u)) * 100 + u.days * 2 + u.minutes / 60, reason: `Used Docket ${u.days} of the ${plural(age(u), "day")} since joining` })),
  );

  const guide = top(
    users
      .filter((u) => (!u.tier || u.tier === "rising") && age(u) >= 21 && u.days >= 12 && u.recent >= 4)
      .map((u) => ({ id: u.id, score: loyalty(u), reason: `${u.tier === "rising" ? "Rising Guide ready to move up. " : ""}${plural(u.days, "active day")}, ${u.recent} in the last 2 weeks` })),
  );

  const ogOpen = Math.max(0, OG_SEATS - ogTaken);
  const og = top(
    users
      .filter((u) => u.tier === "guide" && age(u) >= 45 && u.days >= 30 && u.recent >= 7)
      .map((u) => ({ id: u.id, score: loyalty(u), reason: `${plural(u.days, "active day")} over ${plural(age(u), "day")}, ${u.recent} of the last 14` })),
  );

  return { rising, guide, og, ogOpen };
}
