import { prisma } from "@/lib/prisma";
import { asTier, tierRank, TIERS, type GuideTier } from "@/lib/guide-tiers";

export * from "@/lib/guide-tiers";

/*
 * Docket Guides: loyal students the admin trusts. A Guide gets a mark on
 * their avatar, a "Guide desk" in Settings, and their ideas and bug reports
 * go to the top of the admin's list with a Guide tag. Stored as `guide` in
 * the account's settings JSON (User.workspaceEmoji), so no migration.
 */

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function guideSinceFromJson(raw: string | null | undefined): string | null {
  const g = readJson(raw).guide as { since?: unknown } | undefined;
  return g && typeof g.since === "string" ? g.since : null;
}

/** The account's Guide tier, or null when they aren't a Guide. */
export function guideTierFromJson(raw: string | null | undefined): GuideTier | null {
  const g = readJson(raw).guide as { since?: unknown; tier?: unknown } | undefined;
  return g && typeof g.since === "string" ? asTier(g.tier) : null;
}

/** The old OG gift, kept for OGs on top of the OG set. */
export const OG_GIFTS = ["title-og"];

/** Make someone a Guide at a tier, move them to another tier, or (null)
 * take Guide away. Items they were given stay theirs. */
export async function setGuide(userId: string, tier: GuideTier | boolean | null): Promise<void> {
  const t: GuideTier | null = tier === true ? "guide" : tier === false ? null : tier;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  const prev = guideFromJson(u?.workspaceEmoji);
  if (t) {
    const now = new Date().toISOString();
    const prevTier = prev ? asTier(prev.tier) : null;
    raw.guide = { ...(prev ?? {}), since: prev?.since ?? now, tier: t, tierSince: prevTier === t ? (prev?.tierSince ?? prev?.since ?? now) : now };
  } else delete raw.guide;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
  if (t) {
    // Their tier's whole set goes in the locker straight away.
    // Imported here because the rewards server imports this file.
    const [{ grantItem }, { SHOP }] = await Promise.all([import("@/lib/rewards/server"), import("@/lib/rewards/catalog")]);
    const ids = SHOP.filter((x) => x.guideOnly && tierRank(x.guideTier ?? "guide") <= tierRank(t)).map((x) => x.id);
    if (t === "og") ids.push(...OG_GIFTS);
    for (const id of ids) await grantItem(userId, id);
  }
}

/* ------------------------------------------------------------ Guide powers
   Everything a Guide can do is small, capped per week, and checked here on
   the server, so it can't be farmed:
   How big each power is depends on the tier (see guide-tiers.ts).
   - a weekly gem stipend (once per week),
   - kudos: a few a week, gems to anyone on Docket (never yourself, never
     the same person twice in a week, preset messages only),
   - gifts: a few streak freezes a month for anyone on Docket (not Rising),
   - a league shout: one short line a week on your group's board, filtered,
     and the admin can remove it (not for Rising Guides),
   - a vote in the Guide Council poll (not for Rising Guides). */

export const GUIDE_STIPEND = TIERS.guide.stipend;
export const KUDOS_PER_WEEK = TIERS.guide.kudos;
export const KUDOS_GEMS = 15;
export const SHOUT_MAX = 90;
export const KUDOS_MESSAGES = [
  "Great week, keep it going!",
  "Your streak is inspiring.",
  "You're crushing it.",
  "Proud of the work you're putting in.",
  "Locked in. Love to see it.",
  "Thanks for showing up every day.",
];

export type GuideData = {
  since: string;
  tier?: GuideTier;
  tierSince?: string;
  /** The last tier they saw the celebration for. */
  celebrated?: GuideTier;
  chest?: { week: string };
  chests?: number;
  nominations?: { month: string; to: { id: string; reason: number; at: string }[] };
  nominatedTotal?: number;
  stipendWeek?: string;
  kudos?: { week: string; to: string[] };
  shout?: { week: string; text: string; at: string };
  kudosGiven?: number;
  /** Weeks in a row the chest was opened, and the best run ever. */
  chestStreak?: number;
  bestStreak?: number;
  /** Streak freezes given this month, and ever. */
  gifts?: { month: string; to: string[] };
  gifted?: number;
  /** Chests opened in the current season, for its title. */
  season?: { key: string; chests: number };
};

export function guideFromJson(raw: string | null | undefined): GuideData | null {
  const g = readJson(raw).guide as Partial<GuideData> | undefined;
  return g && typeof g.since === "string" ? (g as GuideData) : null;
}

export const isoWeek = (d = new Date()) => {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day);
  return x.toISOString().slice(0, 10);
};

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

export async function updateGuide(userId: string, fn: (g: GuideData) => GuideData): Promise<GuideData | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  const g = guideFromJson(u?.workspaceEmoji);
  if (!g) return null;
  const next = fn(g);
  raw.guide = next;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: JSON.stringify(raw) } });
  return next;
}

const BANNED = ["fuck", "shit", "bitch", "cunt", "dick", "pussy", "nigg", "fag", "retard", "slut", "whore", "kys", "kill yourself", "porn", "sex"];

/** Why a shout isn't allowed, or null when it's fine. */
export function shoutProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write something first";
  if (t.length > SHOUT_MAX) return `Keep it under ${SHOUT_MAX} characters`;
  const low = t.toLowerCase().replace(/[^a-z ]/g, "");
  if (BANNED.some((w) => low.includes(w))) return "Keep it friendly";
  if (/https?:|www\.|\.(com|net|org|gg|io|me)\b/i.test(t)) return "No links";
  if (/@\w|\d{5,}/.test(t)) return "No handles or numbers like phone numbers";
  return null;
}

/* The Guide Council poll lives in one SiteFlag row (admin writes it). */
export type GuidePoll = { id: string; question: string; options: string[]; votes: Record<string, number>; open: boolean; createdAt: string };

export async function readPoll(): Promise<GuidePoll | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: "guide-poll" } }).catch(() => null);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as GuidePoll;
  } catch {
    return null;
  }
}

export async function writePoll(poll: GuidePoll | null): Promise<void> {
  if (!poll) {
    await prisma.siteFlag.deleteMany({ where: { key: "guide-poll" } });
    return;
  }
  await prisma.siteFlag.upsert({ where: { key: "guide-poll" }, create: { key: "guide-poll", value: JSON.stringify(poll) }, update: { value: JSON.stringify(poll) } });
}
