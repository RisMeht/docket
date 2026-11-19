import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { ACTIVE_DAYS, campaignLive, leaderboard, monthOf, readCampaign, referralFromJson, roleFor, settleMonthly, writeCampaign } from "@/lib/referral";

/** Growth: the invite funnel, leaderboards, Ambassadors, recent invites and
 * the invite push. */
export async function GET() {
  try {
    await requireAdmin();
    const rows = await prisma.user.findMany({
      where: { workspaceEmoji: { contains: '"referral"' } },
      select: { id: true, name: true, isActive: true, createdAt: true, workspaceEmoji: true, canvasConnection: { select: { id: true } }, _count: { select: { activityDays: true } } },
    });
    const names = new Map(rows.map((r) => [r.id, r.name]));
    const invited = rows.filter((r) => referralFromJson(r.workspaceEmoji).by);
    const missing = [...new Set(invited.map((r) => referralFromJson(r.workspaceEmoji).by!.userId).filter((id) => !names.has(id)))];
    if (missing.length) for (const u of await prisma.user.findMany({ where: { id: { in: missing } }, select: { id: true, name: true } })) names.set(u.id, u.name);
    const month = monthOf();
    const state = (r: (typeof rows)[number]) => {
      const ref = referralFromJson(r.workspaceEmoji);
      return { paid: !!ref.paidAt && ref.paidAt !== "blocked", blocked: ref.paidAt === "blocked", canvas: !!r.canvasConnection, days: r._count.activityDays, at: ref.by!.at, paidAt: ref.paidAt, by: ref.by!.userId };
    };
    const funnel = {
      invited: invited.length,
      canvas: invited.filter((r) => state(r).canvas).length,
      allIn: invited.filter((r) => state(r).paid).length,
      blocked: invited.filter((r) => state(r).blocked).length,
      thisMonth: invited.filter((r) => state(r).paid && state(r).paidAt!.startsWith(month)).length,
      joinedThisMonth: invited.filter((r) => state(r).at.startsWith(month)).length,
    };
    const ambassadors = rows
      .map((r) => ({ id: r.id, name: r.name, paid: referralFromJson(r.workspaceEmoji).paid ?? 0 }))
      .filter((r) => r.paid > 0)
      .sort((a, b) => b.paid - a.paid)
      .slice(0, 30)
      .map((r) => ({ ...r, role: roleFor(r.paid)?.name ?? null }));
    const recent = invited
      .map((r) => {
        const st = state(r);
        return { id: r.id, name: r.name, active: r.isActive, paid: st.paid, blocked: st.blocked, canvas: st.canvas, days: st.days, at: st.at, byName: names.get(st.by) ?? "Someone", byId: st.by };
      })
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 25);
    const [monthBoard, allTime, campaign, last] = await Promise.all([leaderboard(month, 10), leaderboard(undefined, 10), readCampaign(), settleMonthly().catch(() => null)]);
    return NextResponse.json({ funnel, activeDays: ACTIVE_DAYS, month: monthBoard, allTime, ambassadors, recent, campaign, live: campaignLive(campaign), lastMonth: last });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("end") }),
  z.object({ action: z.literal("start"), multiplier: z.number().int().min(2).max(3), days: z.number().int().min(1).max(14), title: z.string().trim().min(3).max(120) }),
]);

/** Start or end a gems boost without a pop-up. */
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = schema.parse(await request.json());
    if (body.action === "end") {
      await writeCampaign(null);
      await audit("invite_boost_end", null);
    } else {
      const now = new Date();
      await writeCampaign({ title: body.title, body: "", multiplier: body.multiplier, startsAt: now.toISOString(), endsAt: new Date(now.getTime() + body.days * 86400_000).toISOString() });
      await audit("invite_boost_start", null, `${body.multiplier}x for ${body.days}d`);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
