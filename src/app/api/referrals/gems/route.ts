import { NextResponse } from "next/server";
import { REFERRAL_GEMS, campaignLive, liveMultiplier, readCampaign } from "@/lib/referral";

/*
 * What an invite is worth right now, for every place that mentions it
 * (sign-up banner, top bar, share sheets). One number, so a popup never
 * says 300 while the Invite page says 600 during a campaign. Public: the
 * sign-up page shows it before there's an account.
 */
export async function GET() {
  const c = await readCampaign().catch(() => null);
  const live = c && campaignLive(c) ? c : null;
  // Includes the holiday double, so every popup matches what's paid.
  const multiplier = await liveMultiplier().catch(() => (live ? Math.max(1, Math.min(3, live.multiplier)) : 1));
  return NextResponse.json(
    { base: REFERRAL_GEMS, multiplier, gems: REFERRAL_GEMS * multiplier, endsAt: live?.endsAt ?? null },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } }
  );
}
