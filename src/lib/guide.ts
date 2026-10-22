import { prisma } from "@/lib/prisma";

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

export async function setGuide(userId: string, on: boolean): Promise<void> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  if (on) raw.guide = { since: guideSinceFromJson(u?.workspaceEmoji) ?? new Date().toISOString() };
  else delete raw.guide;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
  if (on) {
    // New Guides get the whole Guide set in their locker straight away.
    // Imported here because the rewards server imports this file.
    const [{ grantItem }, { SHOP }] = await Promise.all([import("@/lib/rewards/server"), import("@/lib/rewards/catalog")]);
    for (const i of SHOP.filter((x) => x.guideOnly)) await grantItem(userId, i.id);
  }
}

/* ------------------------------------------------------------ Guide powers
   Everything a Guide can do is small, capped per week, and checked here on
   the server, so it can't be farmed:
   - a weekly gem stipend (once per week),
   - kudos: up to 3 a week, each +15 gems to someone in your own league group
     (never yourself, never the same person twice in a week, preset messages
     only),
   - a league shout: one short line a week on your group's board, filtered,
     and the admin can remove it,
   - a vote in the Guide Council poll. */

export const GUIDE_STIPEND = 40;
export const KUDOS_PER_WEEK = 3;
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
  stipendWeek?: string;
  kudos?: { week: string; to: string[] };
  shout?: { week: string; text: string; at: string };
  kudosGiven?: number;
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
