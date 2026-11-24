import { DateTime } from "luxon";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { grantCanes, grantFreezes, grantGems, grantItem } from "@/lib/rewards/server";
import { holidayOn } from "@/lib/rewards/holiday";
import { SHOP, itemById } from "@/lib/rewards/catalog";
import { ACTIVE_DAYS, LADDER, MAX_PAID, MONTHLY_PRIZES, MONTHLY_TITLE, NUDGE_DAYS, REFERRAL_GEMS, campaignLive, gemsFor, roleFor, type InviteCampaign } from "@/lib/referral-tiers";

export * from "@/lib/referral-tiers";
import { displayName } from "@/lib/rewards/league-rules";
import { hasPush, sendPush } from "@/lib/push";

/*
 * Invite friends. Every student has a short code (docketplanner.me/r/CODE).
 * A friend who signs up through it is linked to the inviter, and once that
 * friend is real (Canvas connected and Docket used on 3 different days),
 * both get 300 gems (more during an invite campaign), the friend gets the
 * "Plus one" icon, and the inviter climbs the Ambassador ladder (see
 * referral-tiers.ts). The top 3 inviters each month win prizes.
 *
 * Abuse guards: only brand new accounts can be referred (made within 7 days
 * of claiming), never yourself, never an extra workspace or anyone in your
 * workspace group, never someone on the same Canvas account as you, one
 * inviter per student, and rewards stop after 50 friends.
 * Stored as `referral` in the settings JSON (User.workspaceEmoji).
 */

export type { ReferralData } from "@/lib/referral-tiers";
import type { ReferralData } from "@/lib/referral-tiers";

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
export const referralFromJson = (raw: string | null | undefined): ReferralData => (readJson(raw).referral as ReferralData | undefined) ?? {};

async function patch(userId: string, fn: (r: ReferralData) => ReferralData) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  raw.referral = fn((raw.referral as ReferralData | undefined) ?? {});
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: JSON.stringify(raw) } });
  return raw.referral as ReferralData;
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const isCode = (c: string) => /^[A-Z2-9]{6}$/.test(c);

export async function codeFor(userId: string): Promise<string> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const have = referralFromJson(u?.workspaceEmoji).code;
  if (have) return have;
  for (let i = 0; i < 8; i++) {
    const bytes = randomBytes(6);
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
    if (!(await ownerOf(code))) {
      await patch(userId, (r) => ({ ...r, code }));
      return code;
    }
  }
  throw new Error("Couldn't make a code");
}

export async function ownerOf(code: string): Promise<{ id: string; name: string } | null> {
  if (!isCode(code)) return null;
  const u = await prisma.user.findFirst({ where: { isActive: true, workspaceEmoji: { contains: `"code":"${code}"` } }, select: { id: true, name: true } });
  return u;
}

async function notify(userId: string, title: string, body: string, tag: string) {
  await prisma.adminNotification.create({ data: { userId, batchId: `ref:${tag}`, title, body } });
  if (await hasPush(userId)) await sendPush(userId, { title, body, url: "/rewards?tab=refer", tag: `ref-${tag}` });
}

/** Links a new account to whoever invited it. Returns why not, or null. */
export async function claimReferral(userId: string, code: string): Promise<string | null> {
  const inviter = await ownerOf(code);
  if (!inviter) return "That invite link doesn't work";
  if (inviter.id === userId) return "That's your own link";
  const [me, them] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, workspaceEmoji: true, workspaceGroupId: true, passwordHash: true, canvasConnection: { select: { canvasUserId: true, baseUrl: true } } } }),
    prisma.user.findUnique({ where: { id: inviter.id }, select: { workspaceGroupId: true, canvasConnection: { select: { canvasUserId: true, baseUrl: true } } } }),
  ]);
  if (!me || !them) return "Not found";
  if (referralFromJson(me.workspaceEmoji).by) return "You were already invited";
  if (Date.now() - me.createdAt.getTime() > 7 * 86400_000) return "Invites are for new accounts";
  if (me.passwordHash.startsWith("workspace:")) return "Not for workspaces";
  if (me.workspaceGroupId && me.workspaceGroupId === them.workspaceGroupId) return "That's your own account";
  if (sameCanvas(me.canvasConnection, them.canvasConnection)) return "That's your own Canvas account";
  const mult = await liveMultiplier();
  await patch(userId, (r) => ({ ...r, by: { userId: inviter.id, at: new Date().toISOString(), mult } }));
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  await notify(inviter.id, `${displayName(u?.name ?? null)} joined with your invite`, `Once they connect Canvas and use Docket on ${ACTIVE_DAYS} days, you both get ${REFERRAL_GEMS * mult} gems.`, `join:${userId}`);
  // Whoever you invite (or who invited you) is your friend on Docket too.
  await import("@/lib/friends").then((f) => f.befriend(inviter.id, userId)).catch(() => {});
  return null;
}

const sameCanvas = (a?: { canvasUserId: string | null; baseUrl: string } | null, b?: { canvasUserId: string | null; baseUrl: string } | null) =>
  !!a?.canvasUserId && !!b?.canvasUserId && a.canvasUserId === b.canvasUserId && a.baseUrl === b.baseUrl;

export type FriendStatus = { userId: string; name: string; joinedAt: string; canvas: boolean; days: number; active: boolean; paid: boolean; nudgedAt: string | null; canNudge: boolean; gems: number };

/** Everyone a student invited, and how far along each one is. */
export async function friendsOf(userId: string): Promise<FriendStatus[]> {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const nudged = referralFromJson(me?.workspaceEmoji).nudged ?? {};
  const mult = await liveMultiplier();
  const rows = await prisma.user.findMany({
    where: { workspaceEmoji: { contains: `"by":{"userId":"${userId}"` } },
    select: { id: true, name: true, isActive: true, workspaceEmoji: true, canvasConnection: { select: { id: true } }, _count: { select: { activityDays: true } } },
  });
  return rows
    .filter((r) => r.isActive)
    .map((r) => {
      const ref = referralFromJson(r.workspaceEmoji);
      const canvas = !!r.canvasConnection;
      const days = r._count.activityDays;
      return { userId: r.id, name: displayName(r.name), joinedAt: ref.by?.at ?? "", canvas, days, active: canvas && days >= ACTIVE_DAYS, paid: !!ref.paidAt && ref.paidAt !== "blocked", nudgedAt: nudged[r.id] ?? null, canNudge: !ref.paidAt && (!nudged[r.id] || Date.now() - new Date(nudged[r.id]).getTime() > NUDGE_DAYS * 86400_000), gems: ref.gems ?? (ref.paidAt ? REFERRAL_GEMS : gemsFor(ref, mult)) };
    })
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
}

/** Items the ladder gives, for showing prizes. */
export const MILESTONES = SHOP.filter((i) => i.referral).sort((a, b) => (a.referral ?? 0) - (b.referral ?? 0));

/* ----------------------------------------------------------- Campaigns
   One SiteFlag row: the admin starts one from Broadcasts or Growth. */

export async function readCampaign(): Promise<InviteCampaign | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: "invite-campaign" } }).catch(() => null);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as InviteCampaign;
  } catch {
    return null;
  }
}

export async function writeCampaign(c: InviteCampaign | null): Promise<void> {
  if (!c) {
    await prisma.siteFlag.deleteMany({ where: { key: "invite-campaign" } });
    return;
  }
  const value = JSON.stringify(c);
  await prisma.siteFlag.upsert({ where: { key: "invite-campaign" }, create: { key: "invite-campaign", value }, update: { value } });
}

/** Invites pay double over the holidays (or more, if an invite push is on). */
export const HOLIDAY_INVITE_MULT = 2;
export const HOLIDAY_INVITE_CANES = 50;
const holidayNow = () => holidayOn(DateTime.now().setZone("America/Los_Angeles").toISODate()!);

export async function liveMultiplier(): Promise<number> {
  const c = await readCampaign();
  const push = campaignLive(c) ? Math.max(1, Math.min(3, c.multiplier)) : 1;
  return Math.max(push, holidayNow() ? HOLIDAY_INVITE_MULT : 1);
}

/* --------------------------------------------------------- Leaderboard */

export type Inviter = { userId: string; name: string; n: number };

/** Inviters ranked by friends who went all in. With a month ("2026-11"),
 * only friends who went all in that month count. */
export async function leaderboard(month?: string, limit = 10): Promise<Inviter[]> {
  const rows = await prisma.user.findMany({
    where: { workspaceEmoji: { contains: '"paidAt":"' } },
    select: { workspaceEmoji: true },
  });
  const counts = new Map<string, number>();
  for (const r of rows) {
    const ref = referralFromJson(r.workspaceEmoji);
    if (!ref.by || !ref.paidAt || ref.paidAt === "blocked") continue;
    if (month && !ref.paidAt.startsWith(month)) continue;
    counts.set(ref.by.userId, (counts.get(ref.by.userId) ?? 0) + 1);
  }
  const ids = [...counts.keys()];
  const users = await prisma.user.findMany({ where: { id: { in: ids }, isActive: true }, select: { id: true, name: true } });
  return users
    .map((u) => ({ userId: u.id, name: displayName(u.name), n: counts.get(u.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export const monthOf = (d = new Date()) => d.toISOString().slice(0, 7);
const prevMonth = (d = new Date()) => monthOf(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 15)));

/** Pays last month's top 3 inviters, once. Safe to call often. Returns the
 * winners (from the record, if they were already paid). */
export async function settleMonthly(): Promise<{ month: string; winners: { name: string; n: number; gems: number }[] }> {
  const month = prevMonth();
  const key = `invite-month:${month}`;
  const done = await prisma.siteFlag.findUnique({ where: { key } }).catch(() => null);
  if (done) {
    try {
      return { month, winners: JSON.parse(done.value) };
    } catch {
      return { month, winners: [] };
    }
  }
  const top = (await leaderboard(month, 3)).filter((x) => x.n > 0);
  const winners = top.map((w, i) => ({ name: w.name, n: w.n, gems: MONTHLY_PRIZES[i] ?? 0 }));
  // Claim the month first so two runs can't both pay.
  try {
    await prisma.siteFlag.create({ data: { key, value: JSON.stringify(winners) } });
  } catch {
    return { month, winners };
  }
  for (const [i, w] of top.entries()) {
    await grantGems(w.userId, MONTHLY_PRIZES[i] ?? 0);
    if (i === 0) await grantItem(w.userId, MONTHLY_TITLE);
    await notify(w.userId, `You were the #${i + 1} inviter last month`, `+${MONTHLY_PRIZES[i]} gems for bringing ${w.n} friend${w.n === 1 ? "" : "s"} to Docket.${i === 0 ? " You also got the Inviter of the month title." : ""} Thank you!`, `month:${month}:${w.userId}`);
  }
  return { month, winners };
}

/** Nudges a friend who hasn't gone all in yet. Returns why not, or null. */
export async function nudgeFriend(inviterId: string, friendId: string): Promise<string | null> {
  const [me, friend] = await Promise.all([
    prisma.user.findUnique({ where: { id: inviterId }, select: { name: true, workspaceEmoji: true } }),
    prisma.user.findUnique({ where: { id: friendId }, select: { isActive: true, workspaceEmoji: true, canvasConnection: { select: { id: true } } } }),
  ]);
  const ref = referralFromJson(friend?.workspaceEmoji);
  if (!friend?.isActive || ref.by?.userId !== inviterId) return "That isn't one of your friends";
  if (ref.paidAt) return "They're already all in";
  const last = referralFromJson(me?.workspaceEmoji).nudged?.[friendId];
  if (last && Date.now() - new Date(last).getTime() < NUDGE_DAYS * 86400_000) return `You can nudge them again in a few days`;
  await patch(inviterId, (r) => ({ ...r, nudged: { ...(r.nudged ?? {}), [friendId]: new Date().toISOString() } }));
  const step = friend.canvasConnection ? `Use Docket on ${ACTIVE_DAYS} different days` : "Connect Canvas and use Docket a few days";
  await notify(friendId, `${displayName(me?.name ?? null)} is cheering you on`, `${step} and you both get ${gemsFor(ref, await liveMultiplier())} gems.`, `nudge:${inviterId}:${friendId}:${Date.now()}`);
  return null;
}

/** Pays out every friend who has become active (idempotent: a friend is paid
 * once, marked with paidAt). Pass a userId to settle just their invites. */
export async function settleReferrals(inviterId?: string): Promise<number> {
  const pending = await prisma.user.findMany({
    where: { isActive: true, workspaceEmoji: { contains: inviterId ? `"by":{"userId":"${inviterId}"` : `"by":{"userId":` } },
    select: { id: true, name: true, workspaceEmoji: true, canvasConnection: { select: { canvasUserId: true, baseUrl: true } }, _count: { select: { activityDays: true } } },
    take: 500,
  });
  let paid = 0;
  const mult = await liveMultiplier();
  for (const f of pending) {
    const ref = referralFromJson(f.workspaceEmoji);
    if (!ref.by || ref.paidAt || !f.canvasConnection || f._count.activityDays < ACTIVE_DAYS) continue;
    const inviter = await prisma.user.findUnique({ where: { id: ref.by.userId }, select: { id: true, name: true, isActive: true, workspaceEmoji: true, canvasConnection: { select: { canvasUserId: true, baseUrl: true } } } });
    if (!inviter?.isActive) continue;
    if (sameCanvas(f.canvasConnection, inviter.canvasConnection)) {
      await patch(f.id, (r) => ({ ...r, paidAt: "blocked" }));
      continue;
    }
    // Mark first, so two runs at once can't both pay.
    const before = referralFromJson(f.workspaceEmoji);
    if (before.paidAt) continue;
    const gems = gemsFor(before, mult);
    await patch(f.id, (r) => ({ ...r, paidAt: new Date().toISOString(), gems }));
    const count = (referralFromJson(inviter.workspaceEmoji).paid ?? 0) + 1;
    await patch(inviter.id, (r) => ({ ...r, paid: count }));
    const boost = gems > REFERRAL_GEMS ? ` (${gems / REFERRAL_GEMS}x from the invite push)` : "";
    await grantGems(f.id, gems);
    await grantItem(f.id, "icon-plusone");
    // Over the holidays both friends also get the Gift box and some canes,
    // and the inviter gets the Snow mochi.
    const festive = holidayNow();
    if (festive) {
      await grantItem(f.id, "icon-giftbox");
      await grantCanes(f.id, HOLIDAY_INVITE_CANES);
      await grantItem(inviter.id, "icon-giftbox");
      await grantItem(inviter.id, "pet-snowmochi");
      await grantCanes(inviter.id, HOLIDAY_INVITE_CANES);
    }
    await notify(f.id, `+${gems} gems for joining with a friend`, `${displayName(inviter.name)} invited you, so you both got gems${boost}. You also got the Plus one icon.`, `paid-friend:${f.id}`);
    if (count <= MAX_PAID) {
      await grantGems(inviter.id, gems);
      const step = LADDER.find((x) => x.at === count);
      let extra = "";
      if (step) {
        if (step.gems) await grantGems(inviter.id, step.gems);
        if (step.freezes) await grantFreezes(inviter.id, step.freezes);
        for (const id of step.items) await grantItem(inviter.id, id);
        const role = step.role ? ` You're now a Docket ${step.role}!` : "";
        extra = ` You reached ${step.name}: ${step.items.map((id) => itemById(id)?.name).filter(Boolean).join(", ")}${step.gems ? ` and ${step.gems} bonus gems` : ""}.${role}`;
      }
      await notify(inviter.id, `+${gems} gems: ${displayName(f.name)} is all in`, `Thanks for bringing a friend${boost}.${extra}`, `paid:${f.id}`);
    }
    paid++;
  }
  return paid;
}

/** Most successful inviters of all time (first name and last initial). */
export async function topInviters(limit = 5): Promise<{ name: string; n: number }[]> {
  return (await leaderboard(undefined, limit)).map(({ name, n }) => ({ name, n }));
}

/** Someone's Ambassador role from their settings JSON. */
export const ambassadorFromJson = (raw: string | null | undefined) => roleFor(referralFromJson(raw).paid ?? 0);
