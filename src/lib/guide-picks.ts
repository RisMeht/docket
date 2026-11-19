import { OG_SEATS, RULES, type GuideTier } from "@/lib/guide-tiers";

/*
 * Who Docket recommends for each Guide tier. Pure, so it's tested.
 *
 * - Rising: joined in the last 30 days, used Docket on at least half of
 *   those days (4+ days), and still around in the last two weeks.
 * - Guide: here 3+ weeks, 12+ active days, and active lately. Rising Guides
 *   who get there show up too, ready to move up.
 * - OG: Guides who've been here 45+ days with 30+ active days and use it
 *   most days lately. Only while one of the 3 seats is open.
 * - Ambassadors count too: a new student who brought 3 friends is a Rising
 *   pick, and anyone who brought 5 is a Guide pick, whatever their days.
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
  /** Friends they brought who went all in. */
  invites?: number;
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
      .filter((u) => !u.tier && age(u) <= RULES.rising.maxAge && ((u.days >= RULES.rising.minDays && u.days / age(u) >= RULES.rising.minShare && u.recent >= RULES.rising.minRecent) || (u.invites ?? 0) >= 3))
      .map((u) => ({ id: u.id, score: (u.days / age(u)) * 100 + u.days * 2 + u.minutes / 60 + (u.invites ?? 0) * 30, reason: (u.invites ?? 0) >= 3 ? `Ambassador: brought ${plural(u.invites!, "friend")}. Used Docket ${u.days} of ${plural(age(u), "day")}` : `Used Docket ${u.days} of the ${plural(age(u), "day")} since joining` })),
  );

  const guide = top(
    users
      .filter((u) => (!u.tier || u.tier === "rising") && ((age(u) >= RULES.guide.minAge && u.days >= RULES.guide.minDays && u.recent >= RULES.guide.minRecent) || (u.invites ?? 0) >= 5))
      .map((u) => ({ id: u.id, score: loyalty(u) + (u.invites ?? 0) * 20, reason: `${u.tier === "rising" ? "Rising Guide ready to move up. " : ""}${(u.invites ?? 0) >= 3 ? `Brought ${plural(u.invites!, "friend")}. ` : ""}${plural(u.days, "active day")}, ${u.recent} in the last 2 weeks` })),
  );

  const ogOpen = Math.max(0, OG_SEATS - ogTaken);
  const og = top(
    users
      .filter((u) => u.tier === "guide" && age(u) >= RULES.og.minAge && u.days >= RULES.og.minDays && u.recent >= RULES.og.minRecent)
      .map((u) => ({ id: u.id, score: loyalty(u), reason: `${plural(u.days, "active day")} over ${plural(age(u), "day")}, ${u.recent} of the last 14` })),
  );

  return { rising, guide, og, ogOpen };
}
