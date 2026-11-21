/*
 * Docket Ambassadors: the invite ladder. Safe to import on the client.
 *
 * A friend counts once they're "all in": Canvas connected and Docket used on
 * 3 different days. Each one pays both of you. Every step up the ladder pays
 * a bonus on top, and three of the steps are roles of their own:
 * Ambassador (3), Legend (10) and Hall of Fame (25). Ambassadors are also a
 * stepping stone to Docket Guides: they show up in the admin's Guide picks.
 */

export const REFERRAL_GEMS = 300;
export const ACTIVE_DAYS = 3;
/** Friends that pay the inviter. Plenty of room, but not farmable forever. */
export const MAX_PAID = 50;
/** Days between nudges to the same friend. */
export const NUDGE_DAYS = 3;

export type LadderStep = {
  at: number;
  name: string;
  /** A role this step makes you, if any. */
  role: string | null;
  gems: number;
  freezes: number;
  items: string[];
  perk: string;
};

export const LADDER: LadderStep[] = [
  { at: 1, name: "First friend", role: null, gems: 0, freezes: 0, items: ["title-recruiter"], perk: "The Recruiter title" },
  { at: 2, name: "Squad", role: null, gems: 200, freezes: 0, items: ["icon-squad"], perk: "The Squad icon and 200 bonus gems" },
  { at: 3, name: "Ambassador", role: "Ambassador", gems: 500, freezes: 1, items: ["frame-ambassador"], perk: "You become a Docket Ambassador: the Ambassador frame, 500 bonus gems and a streak freeze" },
  { at: 5, name: "Wildfire", role: null, gems: 750, freezes: 2, items: ["flame-wildfire"], perk: "The Wildfire flame, 750 bonus gems, 2 streak freezes and a spot on the Guide shortlist" },
  { at: 10, name: "Legend", role: "Legend", gems: 1500, freezes: 0, items: ["fx-party", "title-ambassador"], perk: "Legend status: Party mode, the Docket Ambassador title and 1,500 bonus gems" },
  { at: 25, name: "Hall of Fame", role: "Hall of Fame", gems: 3000, freezes: 0, items: ["icon-hof", "frame-hof", "title-hof"], perk: "Your name in the Hall of Fame for good, its own icon, frame and title, and 3,000 bonus gems" },
];

export const AMBASSADOR_AT = 3;

/** Gems for the top 3 inviters of each month, plus a title for first place. */
export const MONTHLY_PRIZES = [1000, 600, 300];
export const MONTHLY_TITLE = "title-top-inviter";

/** The highest role someone has reached, or null. */
export function roleFor(paid: number): { name: string; at: number } | null {
  const step = [...LADDER].reverse().find((s) => s.role && paid >= s.at);
  return step ? { name: step.role!, at: step.at } : null;
}

/** The next step up the ladder, or null at the top. */
export const nextStep = (paid: number): LadderStep | null => LADDER.find((s) => s.at > paid) ?? null;

/** What one friend is worth to the inviter right now. */
export const gemsPerFriend = (multiplier = 1) => REFERRAL_GEMS * Math.max(1, multiplier);

/** A double (or triple) gems invite push the admin runs for a while. */
export type InviteCampaign = { title: string; body: string; multiplier: number; startsAt: string; endsAt: string };

export const campaignLive = (c: InviteCampaign | null | undefined, now = Date.now()): c is InviteCampaign =>
  !!c && new Date(c.startsAt).getTime() <= now && new Date(c.endsAt).getTime() > now;

/** `by.mult` locks in the invite campaign that was on when the friend
 * joined, so what we promised then is what gets paid. `gems` is what was
 * actually paid out. */
export type ReferralData = { code?: string; by?: { userId: string; at: string; mult?: number }; paidAt?: string; gems?: number; paid?: number; nudged?: Record<string, string> };

/** Gems this friendship pays each side: the better of the campaign they
 * joined under and the one on now. */
export const gemsFor = (ref: ReferralData, liveMult: number) => REFERRAL_GEMS * Math.max(1, ref.by?.mult ?? 1, liveMult);
