import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { grantGems, grantItem } from "@/lib/rewards/server";
import { SHOP } from "@/lib/rewards/catalog";
import { displayName } from "@/lib/rewards/league-rules";
import { hasPush, sendPush } from "@/lib/push";

/*
 * Invite friends. Every student has a short code (docketplanner.me/r/CODE).
 * A friend who signs up through it is linked to the inviter, and once that
 * friend is real (Canvas connected and Docket used on 3 different days),
 * both get 300 gems, the friend gets the "Plus one" icon, and the inviter
 * climbs the milestones (Recruiter, Squad, Ambassador, Wildfire, Party mode).
 *
 * Abuse guards: only brand new accounts can be referred (made within 7 days
 * of claiming), never yourself, never an extra workspace or anyone in your
 * workspace group, never someone on the same Canvas account as you, one
 * inviter per student, and rewards stop after 25 friends.
 * Stored as `referral` in the settings JSON (User.workspaceEmoji).
 */

export const REFERRAL_GEMS = 300;
export const ACTIVE_DAYS = 3;
export const MAX_PAID = 25;

export type ReferralData = { code?: string; by?: { userId: string; at: string }; paidAt?: string; paid?: number };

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
  if (await hasPush(userId)) await sendPush(userId, { title, body, url: "/invite", tag: `ref-${tag}` });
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
  await patch(userId, (r) => ({ ...r, by: { userId: inviter.id, at: new Date().toISOString() } }));
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  await notify(inviter.id, `${displayName(u?.name ?? null)} joined with your invite`, `Once they connect Canvas and use Docket on ${ACTIVE_DAYS} days, you both get ${REFERRAL_GEMS} gems.`, `join:${userId}`);
  return null;
}

const sameCanvas = (a?: { canvasUserId: string | null; baseUrl: string } | null, b?: { canvasUserId: string | null; baseUrl: string } | null) =>
  !!a?.canvasUserId && !!b?.canvasUserId && a.canvasUserId === b.canvasUserId && a.baseUrl === b.baseUrl;

export type FriendStatus = { userId: string; name: string; joinedAt: string; canvas: boolean; days: number; active: boolean; paid: boolean };

/** Everyone a student invited, and how far along each one is. */
export async function friendsOf(userId: string): Promise<FriendStatus[]> {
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
      return { userId: r.id, name: displayName(r.name), joinedAt: ref.by?.at ?? "", canvas, days, active: canvas && days >= ACTIVE_DAYS, paid: !!ref.paidAt };
    })
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
}

/** The inviter's milestone rewards for a number of paid friends. */
export const MILESTONES = SHOP.filter((i) => i.referral).sort((a, b) => (a.referral ?? 0) - (b.referral ?? 0));

/** Pays out every friend who has become active (idempotent: a friend is paid
 * once, marked with paidAt). Pass a userId to settle just their invites. */
export async function settleReferrals(inviterId?: string): Promise<number> {
  const pending = await prisma.user.findMany({
    where: { isActive: true, workspaceEmoji: { contains: inviterId ? `"by":{"userId":"${inviterId}"` : `"by":{"userId":` } },
    select: { id: true, name: true, workspaceEmoji: true, canvasConnection: { select: { canvasUserId: true, baseUrl: true } }, _count: { select: { activityDays: true } } },
    take: 500,
  });
  let paid = 0;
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
    await patch(f.id, (r) => ({ ...r, paidAt: new Date().toISOString() }));
    const count = (referralFromJson(inviter.workspaceEmoji).paid ?? 0) + 1;
    await patch(inviter.id, (r) => ({ ...r, paid: count }));
    await grantGems(f.id, REFERRAL_GEMS);
    await grantItem(f.id, "icon-plusone");
    await notify(f.id, `+${REFERRAL_GEMS} gems for joining with a friend`, `${displayName(inviter.name)} invited you, so you both got gems. You also got the Plus one icon.`, `paid-friend:${f.id}`);
    if (count <= MAX_PAID) {
      await grantGems(inviter.id, REFERRAL_GEMS);
      const unlocked = MILESTONES.filter((m) => m.referral === count);
      for (const m of unlocked) await grantItem(inviter.id, m.id);
      const extra = unlocked.length ? ` You unlocked ${unlocked.map((m) => m.name).join(" and ")}!` : "";
      await notify(inviter.id, `+${REFERRAL_GEMS} gems: ${displayName(f.name)} is all in`, `Thanks for bringing a friend.${extra}`, `paid:${f.id}`);
    }
    paid++;
  }
  return paid;
}

/** Most successful inviters (first name and last initial). */
export async function topInviters(limit = 5): Promise<{ name: string; n: number }[]> {
  const rows = await prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"paid":' } }, select: { name: true, workspaceEmoji: true } });
  return rows
    .map((r) => ({ name: displayName(r.name), n: referralFromJson(r.workspaceEmoji).paid ?? 0 }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, limit);
}
