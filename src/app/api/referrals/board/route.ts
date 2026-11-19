import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { MONTHLY_PRIZES, REFERRAL_GEMS, campaignLive, leaderboard, monthOf, readCampaign, settleMonthly } from "@/lib/referral";

/** The invite leaderboard for pop-ups: this month's top 5, the all-time top
 * 5, last month's winners and any invite push that's running. */
export async function GET() {
  try {
    const user = await requireUser();
    const [month, allTime, last, campaign] = await Promise.all([leaderboard(monthOf(), 5), leaderboard(undefined, 5), settleMonthly().catch(() => null), readCampaign()]);
    const strip = (xs: typeof month) => xs.map((x) => ({ name: x.name, n: x.n, you: x.userId === user.id }));
    return NextResponse.json({ month: strip(month), allTime: strip(allTime), lastMonth: last, campaign: campaignLive(campaign) ? campaign : null, gems: REFERRAL_GEMS, prizes: MONTHLY_PRIZES });
  } catch (err) {
    return handleApiError(err);
  }
}
