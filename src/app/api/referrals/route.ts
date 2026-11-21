import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";
import {
  ACTIVE_DAYS,
  LADDER,
  MAX_PAID,
  MONTHLY_PRIZES,
  NUDGE_DAYS,
  REFERRAL_GEMS,
  gemsFor,
  campaignLive,
  codeFor,
  friendsOf,
  leaderboard,
  monthOf,
  nudgeFriend,
  readCampaign,
  referralFromJson,
  roleFor,
  settleMonthly,
  settleReferrals,
} from "@/lib/referral";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/rewards/league-rules";

/** Your invite link, your friends' progress, the ladder, the leaderboards
 * and any invite push that's running. */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    if ((await getSession())?.via) return jsonError("Invites are for your own account", 403);
    await settleReferrals(user.id).catch(() => 0);
    const last = await settleMonthly().catch(() => null);
    const code = await codeFor(user.id);
    const month = monthOf();
    const [friends, monthBoard, allTime, fresh, campaign] = await Promise.all([
      friendsOf(user.id),
      leaderboard(month, 50),
      leaderboard(undefined, 10),
      prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } }),
      readCampaign(),
    ]);
    const me = referralFromJson(fresh?.workspaceEmoji);
    const paid = me.paid ?? 0;
    const invitedBy = me.by ? await prisma.user.findUnique({ where: { id: me.by.userId }, select: { name: true } }) : null;
    const myMonth = monthBoard.find((x) => x.userId === user.id);
    const strip = (xs: typeof monthBoard) => xs.map((x) => ({ name: x.name, n: x.n, you: x.userId === user.id }));
    const live = campaignLive(campaign) ? campaign : null;
    return NextResponse.json({
      code,
      link: `${siteUrl(new URL(request.url).origin)}/r/${code}`,
      gems: REFERRAL_GEMS,
      multiplier: live ? Math.max(1, Math.min(3, live.multiplier)) : 1,
      campaign: live,
      activeDays: ACTIVE_DAYS,
      maxPaid: MAX_PAID,
      nudgeDays: NUDGE_DAYS,
      paid,
      role: roleFor(paid),
      ladder: LADDER,
      friends,
      month: { key: month, board: strip(monthBoard.slice(0, 10)), rank: myMonth ? monthBoard.indexOf(myMonth) + 1 : null, mine: myMonth?.n ?? 0, prizes: MONTHLY_PRIZES },
      allTime: strip(allTime),
      lastMonth: last,
      earned: friends.filter((f) => f.paid).reduce((a, f) => a + f.gems, 0) + LADDER.filter((s) => s.at <= paid).reduce((a, s) => a + s.gems, 0),
      invitedBy: invitedBy ? { name: displayName(invitedBy.name), paid: !!me.paidAt, gems: me.gems ?? gemsFor(me, live ? Math.max(1, Math.min(3, live.multiplier)) : 1) } : null,
      // New accounts that came in without the link can still type a code.
      canClaim: !me.by && Date.now() - user.createdAt.getTime() < 7 * 86400_000,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({ action: z.literal("nudge"), friendId: z.string().min(1).max(40) });

/** Nudge a friend who hasn't gone all in yet. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if ((await getSession())?.via) return jsonError("Invites are for your own account", 403);
    const body = schema.parse(await request.json());
    const problem = await nudgeFriend(user.id, body.friendId);
    if (problem) return jsonError(problem, 409);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
