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
  /** Streak freezes a month to give anyone on Docket. */
  gifts: number;
  /** Hours before everyone else that drops open for you. */
  early: number;
  /** The weekly chest's chance of an item, and the odds of each rarity. */
  loot: { chance: number; odds: Partial<Record<"common" | "rare" | "epic" | "legendary", number>> };
};

export const TIERS: Record<GuideTier, TierInfo> = {
  // Gems stay modest on purpose: a Guide should never out-earn the students
  // who do the most work. What Guides get instead is access and luck.
  rising: { name: "Rising Guide", short: "Rising", who: "New to Docket and off to a really strong start", stipend: 25, kudos: 2, kudosGems: 15, nominations: 0, chest: 40, shout: false, vote: false, gifts: 0, early: 24, loot: { chance: 0.2, odds: { common: 60, rare: 40 } } },
  guide: { name: "Docket Guide", short: "Guide", who: "A regular, here week after week", stipend: 50, kudos: 4, kudosGems: 25, nominations: 2, chest: 80, shout: true, vote: true, gifts: 2, early: 48, loot: { chance: 0.3, odds: { rare: 60, epic: 35, legendary: 5 } } },
  og: { name: "OG Guide", short: "OG", who: "One of the 3 most dedicated people on Docket", stipend: 100, kudos: 8, kudosGems: 40, nominations: 4, chest: 150, shout: true, vote: true, gifts: 5, early: 72, loot: { chance: 0.45, odds: { epic: 70, legendary: 30 } } },
};

export const tierRank = (t: GuideTier | null | undefined): number => (t ? GUIDE_TIERS.indexOf(t) + 1 : 0);

export function asTier(v: unknown): GuideTier {
  return v === "rising" || v === "og" ? v : "guide";
}


/** What the chest can drop, in words. */
export const lootLabel = (t: GuideTier) => {
  const o = TIERS[t].loot.odds;
  return o.common ? "a free item" : o.rare ? "a Rare, Epic or Legendary item" : "an Epic or Legendary item";
};

/** Gems a tier is worth in a year if you claim everything, before streaks. */
export const yearlyGems = (t: GuideTier) => (TIERS[t].stipend + TIERS[t].chest) * 52;

/** What each tier gets, written for the student. */
export function perksFor(t: GuideTier): string[] {
  const i = TIERS[t];
  return [
    t === "og" ? "The OG crest on your avatar and a seat on the OG wall" : t === "rising" ? "The Rising crest on your avatar" : "The Guide crest on your avatar",
    `Every drop ${i.early} hours before everyone else, plus the one piece in each drop only Guides can buy`,
    `A weekly chest: ${i.chest} gems (up to double on a streak) and a ${Math.round(i.loot.chance * 100)}% shot at ${lootLabel(t)}`,
    `A ${t === "og" ? 3 : t === "guide" ? 2 : 1} tier head start on every Docket Pass`,
    ...(t === "og" ? ["The Gold owl companion, only for OG Guides"] : []),
    ...(t !== "rising" ? ["The Guide banner behind your name on the league board"] : []),
    `${i.stipend} gems every week`,
    `${i.kudos} kudos a week for anyone on Docket, worth ${i.kudosGems} gems each`,
    ...(i.gifts ? [`Gift ${i.gifts} streak freezes a month to anyone on Docket`] : []),
    ...(i.nominations ? [`Nominate ${i.nominations} classmates for Rising each month`] : []),
    "A limited title each season you stay active, gone for good after",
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
  rising: { maxAge: 30, minDays: 5, minShare: 0.6, minRecent: 5 },
  guide: { minAge: 28, minDays: 20, minRecent: 8, minInvites: 1 },
  og: { minAge: 60, minDays: 45, minRecent: 10, minInvites: 3, minChests: 8 },
} as const;

/** invites: friends they brought who went all in. chests: weekly Guide
 * chests they've opened. */
export type PathStats = { age: number; days: number; recent: number; invites?: number; chests?: number };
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
        { label: `Use Docket on most of your days so far`, have: s.days, need },
        { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.rising.minRecent },
      ]) };
    }
  }
  if (!tier || tier === "rising") {
    return { to: "guide", ...steps([
      { label: "Days since you joined", have: s.age, need: RULES.guide.minAge },
      { label: "Days you've used Docket", have: s.days, need: RULES.guide.minDays },
      { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.guide.minRecent },
      { label: "A friend you brought who went all in", have: s.invites ?? 0, need: RULES.guide.minInvites },
    ]) };
  }
  if (tier === "guide") {
    return { to: "og", ...steps([
      { label: "Days since you joined", have: s.age, need: RULES.og.minAge },
      { label: "Days you've used Docket", have: s.days, need: RULES.og.minDays },
      { label: "Active days in the last 2 weeks", have: s.recent, need: RULES.og.minRecent },
      { label: "Friends you brought who went all in", have: s.invites ?? 0, need: RULES.og.minInvites },
      { label: "Weekly chests opened as a Guide", have: s.chests ?? 0, need: RULES.og.minChests },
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
    { id: "lift", title: k === 1 ? "Lift someone up" : `Lift ${k} people up`, hint: k === 1 ? "Give a kudos to anyone on Docket" : `Give ${k} kudos to anyone on Docket`, have: Math.min(m.kudosThisWeek, k), need: k },
    voiceByVote
      ? { id: "voice", title: "Have your say", hint: "Vote in this week's Council", have: m.votedThisWeek ? 1 : 0, need: 1 }
      : { id: "voice", title: "Make Docket better", hint: "Send one idea or bug through your direct line", have: m.ideaThisWeek ? 1 : 0, need: 1 },
  ];
}

/* ------------------------------------------------------- Chest streaks
   Open the chest in back-to-back weeks and it grows. Miss a week and the
   streak starts over. */

export function streakBoost(weeks: number): number {
  if (weeks >= 8) return 2;
  if (weeks >= 4) return 1.5;
  if (weeks >= 2) return 1.25;
  return 1;
}

/** Weeks in a row a streak needs for each boost, for showing what's next. */
export const STREAK_STEPS = [
  { weeks: 2, boost: 1.25 },
  { weeks: 4, boost: 1.5 },
  { weeks: 8, boost: 2 },
];

/* ------------------------------------------------------------ Standing
   A crest is kept, not just given. Weeks since the last chest: 0 or 1 is
   fine, 2 is a warning, 3 or more and Rishaan sees you're slipping. */

export type Standing = "good" | "warning" | "at-risk";
export const standingFor = (weeksSinceChest: number): Standing => (weeksSinceChest >= 3 ? "at-risk" : weeksSinceChest >= 2 ? "warning" : "good");

/* ------------------------------------------------------------- Seasons
   Each school season has one Guide title. Open SEASON_CHESTS chests during
   it and it's yours. When the season ends it never comes back. */

export const SEASON_CHESTS = 4;
export type Season = { key: string; name: string; item: string; ends: string };

export const SEASONS: Season[] = [
  { key: "2026-fall", name: "Fall '26", item: "title-guide-fall26", ends: "2027-01-01" },
  { key: "2027-spring", name: "Spring '27", item: "title-guide-spring27", ends: "2027-07-01" },
  { key: "2027-fall", name: "Fall '27", item: "title-guide-fall27", ends: "2028-01-01" },
];

export function seasonAt(d = new Date()): Season | null {
  const iso = d.toISOString().slice(0, 10);
  return SEASONS.find((s) => iso < s.ends && iso >= (SEASONS[SEASONS.indexOf(s) - 1]?.ends ?? "2026-08-01")) ?? null;
}

/* ----------------------------------------------------------- Milestones */

export type MilestoneInput = { kudosGiven: number; ideas: number; fixed: number; chests: number; weeksAsGuide: number; nominated: number; bestStreak?: number; gifted?: number };
export type Milestone = { id: string; name: string; desc: string; have: number; need: number; tier: "bronze" | "silver" | "gold" | "diamond" };

export function milestonesFor(m: MilestoneInput): Milestone[] {
  return [
    { id: "kudos-1", name: "First kudos", desc: "Give your first kudos", have: m.kudosGiven, need: 1, tier: "bronze" },
    { id: "kudos-25", name: "Hype squad", desc: "Give 25 kudos", have: m.kudosGiven, need: 25, tier: "gold" },
    { id: "idea-1", name: "Idea maker", desc: "Send your first idea", have: m.ideas, need: 1, tier: "bronze" },
    { id: "fixed-1", name: "Shipped it", desc: "Have an idea or bug of yours fixed", have: m.fixed, need: 1, tier: "silver" },
    { id: "chest-4", name: "Full month", desc: "Open 4 weekly chests", have: m.chests, need: 4, tier: "silver" },
    { id: "nominate-1", name: "Talent scout", desc: "Nominate a classmate for Rising", have: m.nominated, need: 1, tier: "silver" },
    { id: "gift-5", name: "Lifeline", desc: "Gift 5 streak freezes", have: m.gifted ?? 0, need: 5, tier: "gold" },
    { id: "streak-8", name: "Double up", desc: "Open your chest 8 weeks in a row", have: m.bestStreak ?? 0, need: 8, tier: "diamond" },
    { id: "weeks-26", name: "Half a year", desc: "Be a Guide for 26 weeks", have: m.weeksAsGuide, need: 26, tier: "diamond" },
  ];
}

/** Preset reasons for a Rising nomination (no free text, so nothing to moderate). */
export const NOMINATION_REASONS = ["Always on top of their work", "Just started and already locked in", "Helps everyone around them", "Never misses a day"];
