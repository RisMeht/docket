import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";
import { ACTIVE_DAYS, MAX_PAID, MILESTONES, REFERRAL_GEMS, codeFor, friendsOf, referralFromJson, settleReferrals, topInviters } from "@/lib/referral";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/rewards/league-rules";

/** Your invite link, your friends' progress, milestones and top inviters. */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    if ((await getSession())?.via) return jsonError("Invites are for your own account", 403);
    await settleReferrals(user.id).catch(() => 0);
    const code = await codeFor(user.id);
    const [friends, top, fresh] = await Promise.all([friendsOf(user.id), topInviters(), prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } })]);
    const me = referralFromJson(fresh?.workspaceEmoji);
    const invitedBy = me.by ? await prisma.user.findUnique({ where: { id: me.by.userId }, select: { name: true } }) : null;
    return NextResponse.json({
      code,
      link: `${siteUrl(new URL(request.url).origin)}/r/${code}`,
      gems: REFERRAL_GEMS,
      activeDays: ACTIVE_DAYS,
      maxPaid: MAX_PAID,
      paid: me.paid ?? 0,
      friends,
      milestones: MILESTONES.map((m) => ({ id: m.id, name: m.name, kind: m.kind, at: m.referral })),
      top,
      invitedBy: invitedBy ? { name: displayName(invitedBy.name), paid: !!me.paidAt } : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
