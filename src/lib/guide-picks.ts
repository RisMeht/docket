import { OG_SEATS, RULES, type GuideTier } from "@/lib/guide-tiers";

/*
 * Who Docket recommends for each Guide tier. Pure, so it's tested.
 *
 * The numbers live in RULES (guide-tiers.ts), the same checklist students see.
 * - Rising: joined in the last 30 days and used Docket on most of them.
 * - Guide: here 4+ weeks, 20+ active days, active most days lately and
 *   brought a friend who went all in. Rising Guides who get there show up
 *   too, ready to move up.
 * - OG: Guides here 60+ days with 45+ active days, almost every day lately,
 *   3 friends brought and 8 chests opened. Only while a seat is open.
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
  /** Weekly Guide chests opened. */
  chests?: number;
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
      .filter((u) => (!u.tier || u.tier === "rising") && ((age(u) >= RULES.guide.minAge && u.days >= RULES.guide.minDays && u.recent >= RULES.guide.minRecent && (u.invites ?? 0) >= RULES.guide.minInvites) || (u.invites ?? 0) >= 5))
      .map((u) => ({ id: u.id, score: loyalty(u) + (u.invites ?? 0) * 20, reason: `${u.tier === "rising" ? "Rising Guide ready to move up. " : ""}${(u.invites ?? 0) >= 3 ? `Brought ${plural(u.invites!, "friend")}. ` : ""}${plural(u.days, "active day")}, ${u.recent} in the last 2 weeks` })),
  );

  const ogOpen = Math.max(0, OG_SEATS - ogTaken);
  const og = top(
    users
      .filter((u) => u.tier === "guide" && age(u) >= RULES.og.minAge && u.days >= RULES.og.minDays && u.recent >= RULES.og.minRecent && (u.invites ?? 0) >= RULES.og.minInvites && (u.chests ?? 0) >= RULES.og.minChests)
      .map((u) => ({ id: u.id, score: loyalty(u), reason: `${plural(u.days, "active day")} over ${plural(age(u), "day")}, ${u.recent} of the last 14` })),
  );

  return { rising, guide, og, ogOpen };
}
