/*
 * Docket Guides: the three tiers, their weekly missions, the path to the next
 * tier and the milestones. Pure and safe to import on the client.
 *
 * - Rising Guide: new to Docket and off to a really strong start.
 * - Docket Guide: a regular who's been here week after week.
 * - OG Guide: the hardcore few. Only 3 seats, next to Rishaan.
 *
 * Accounts that were Guides before tiers existed have no tier stored and
 * count as "guide".
 */

export type GuideTier = "rising" | "guide" | "og";

export const GUIDE_TIERS: GuideTier[] = ["rising", "guide", "og"];
export const OG_SEATS = 3;

export type TierInfo = {
  name: string;
  short: string;
  /** One line on who it's for. */
  who: string;
  stipend: number;
  kudos: number;
  kudosGems: number;
  /** Rising nominations a month. */
  nominations: number;
  /** Bonus gems for finishing all 3 weekly missions. */
  chest: number;
  shout: boolean;
  vote: boolean;
};

export const TIERS: Record<GuideTier, TierInfo> = {
  rising: { name: "Rising Guide", short: "Rising", who: "New to Docket and off to a really strong start", stipend: 20, kudos: 1, kudosGems: 15, nominations: 0, chest: 30, shout: false, vote: false },
  guide: { name: "Docket Guide", short: "Guide", who: "A regular, here week after week", stipend: 40, kudos: 3, kudosGems: 15, nominations: 1, chest: 60, shout: true, vote: true },
  og: { name: "OG Guide", short: "OG", who: "One of the 3 most dedicated people on Docket", stipend: 80, kudos: 5, kudosGems: 25, nominations: 2, chest: 100, shout: true, vote: true },
};

export const tierRank = (t: GuideTier | null | undefined): number => (t ? GUIDE_TIERS.indexOf(t) + 1 : 0);

export function asTier(v: unknown): GuideTier {
  return v === "rising" || v === "og" ? v : "guide";
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** What each tier gets, written for the student. */
export function perksFor(t: GuideTier): string[] {
  const i = TIERS[t];
  return [
    t === "og" ? "The OG crest on your avatar and a seat on the OG wall" : t === "rising" ? "The Rising crest on your avatar" : "The Guide crest on your avatar",
    `${i.stipend} gems every week, plus a ${i.chest} gem chest for your weekly missions`,
    `${i.kudos} kudos a week to give, worth ${i.kudosGems} gems each`,
    ...(i.nominations ? [`Nominate ${i.nominations === 1 ? "a classmate" : `${i.nominations} classmates`} for Rising each month`] : []),
    ...(i.shout ? ["A shout on your league's board"] : []),
    ...(i.vote ? ["A vote on what Docket builds next"] : []),
    t === "rising" ? "The Rising set: icon, frame, flame, glow and title" : t === "og" ? "Every Guide item, plus the OG set nobody else can get" : "The Guide set: icon, frame, flame, glow, effect, sound and title",
  ];
}

/* ------------------------------------------------------------- The path
   The same rules Docket uses to recommend people to the admin, shown to the
   student as a checklist. Meeting them puts you on the shortlist; Rishaan
   still makes the call. */

export const RULES = {
  rising: { maxAge: 30, minDays: 4, minShare: 0.5, minRecent: 3 },
  guide: { minAge: 21, minDays: 12, minRecent: 4 },
  og: { minAge: 45, minDays: 30, minRecent: 7 },
} as const;

export type PathStats = { age: number; days: number; recent: number };
export type PathStep = { label: string; have: number; need: number };
export type Path = { to: GuideTier; steps: PathStep[]; ready: boolean } | null;

/** The next tier someone can work toward, and how close they are. */
export function pathFor(tier: GuideTier | null, s: PathStats): Path {
  const steps = (xs: PathStep[]) => ({ steps: xs, ready: xs.every((x) => x.have >= x.need) });
  if (!tier) {
    // Brand new students aim for Rising; everyone else for Guide.
    if (s.age <= RULES.rising.maxAge) {
      const need = Math.max(RULES.rising.minDays, Math.ceil(s.age * RULES.rising.minShare));
      return { to: "rising", ...steps([
        { label: `Use Docket on half your days so far`, have: s.days, need },
        { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.rising.minRecent },
      ]) };
    }
  }
  if (!tier || tier === "rising") {
    return { to: "guide", ...steps([
      { label: "Days since you joined", have: s.age, need: RULES.guide.minAge },
      { label: "Days you've used Docket", have: s.days, need: RULES.guide.minDays },
      { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.guide.minRecent },
    ]) };
  }
  if (tier === "guide") {
    return { to: "og", ...steps([
      { label: "Days since you joined", have: s.age, need: RULES.og.minAge },
      { label: "Days you've used Docket", have: s.days, need: RULES.og.minDays },
      { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.og.minRecent },
    ]) };
  }
  return null;
}

/* ------------------------------------------------------------- Missions
   Three a week, checked from real activity. Finish all three and the
   week's chest opens. */

export type MissionInput = { activeThisWeek: number; kudosThisWeek: number; ideaThisWeek: boolean; votedThisWeek: boolean; pollOpen: boolean };
export type Mission = { id: string; title: string; hint: string; have: number; need: number };

export const SHOW_UP_DAYS = 4;

export function missionsFor(tier: GuideTier, m: MissionInput): Mission[] {
  const k = Math.min(TIERS[tier].kudos, 2);
  const voiceByVote = TIERS[tier].vote && m.pollOpen;
  return [
    { id: "show-up", title: `Show up ${SHOW_UP_DAYS} days`, hint: "Open Docket on 4 different days this week", have: Math.min(m.activeThisWeek, SHOW_UP_DAYS), need: SHOW_UP_DAYS },
    { id: "lift", title: k === 1 ? "Lift someone up" : `Lift ${k} people up`, hint: k === 1 ? "Give a kudos to someone in your league" : `Give ${k} kudos to people in your league`, have: Math.min(m.kudosThisWeek, k), need: k },
    voiceByVote
      ? { id: "voice", title: "Have your say", hint: "Vote in this week's Council", have: m.votedThisWeek ? 1 : 0, need: 1 }
      : { id: "voice", title: "Make Docket better", hint: "Send one idea or bug through your direct line", have: m.ideaThisWeek ? 1 : 0, need: 1 },
  ];
}

/* ----------------------------------------------------------- Milestones */

export type MilestoneInput = { kudosGiven: number; ideas: number; fixed: number; chests: number; weeksAsGuide: number; nominated: number };
export type Milestone = { id: string; name: string; desc: string; have: number; need: number; tier: "bronze" | "silver" | "gold" | "diamond" };

export function milestonesFor(m: MilestoneInput): Milestone[] {
  return [
    { id: "kudos-1", name: "First kudos", desc: "Give your first kudos", have: m.kudosGiven, need: 1, tier: "bronze" },
    { id: "kudos-25", name: "Hype squad", desc: "Give 25 kudos", have: m.kudosGiven, need: 25, tier: "gold" },
    { id: "idea-1", name: "Idea maker", desc: "Send your first idea", have: m.ideas, need: 1, tier: "bronze" },
    { id: "fixed-1", name: "Shipped it", desc: "Have an idea or bug of yours fixed", have: m.fixed, need: 1, tier: "silver" },
    { id: "chest-4", name: "Full month", desc: "Open 4 weekly chests", have: m.chests, need: 4, tier: "silver" },
    { id: "nominate-1", name: "Talent scout", desc: "Nominate a classmate for Rising", have: m.nominated, need: 1, tier: "silver" },
    { id: "weeks-26", name: "Half a year", desc: "Be a Guide for 26 weeks", have: m.weeksAsGuide, need: 26, tier: "diamond" },
  ];
}

/** Preset reasons for a Rising nomination (no free text, so nothing to moderate). */
export const NOMINATION_REASONS = ["Always on top of their work", "Just started and already locked in", "Helps everyone around them", "Never misses a day"];
