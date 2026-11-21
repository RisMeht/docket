import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { claimReferral, gemsFor, referralFromJson, liveMultiplier } from "@/lib/referral";
import { prisma } from "@/lib/prisma";
import { parseInviteCode } from "@/lib/invite-code";

/** Links a new account to the friend who invited it. The code comes from
 * the body (typed in, or saved on this device at sign-up) or from the
 * cookie the invite link set. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = (await request.json().catch(() => ({}))) as { code?: unknown };
    const typed = typeof body.code === "string" ? body.code : "";
    const code = parseInviteCode(typed) ?? parseInviteCode(request.cookies.get("docket_ref")?.value ?? "");
    const problem = code ? await claimReferral(user.id, code) : typed ? "That code doesn't look right. It's 6 letters and numbers." : "No invite";
    // What they'll each get, locked in when they joined.
    let gems: number | null = null;
    if (!problem) {
      const me = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
      gems = gemsFor(referralFromJson(me?.workspaceEmoji), await liveMultiplier());
    }
    const res = NextResponse.json({ ok: !problem, problem, gems });
    res.cookies.delete("docket_ref");
    res.cookies.delete("docket_ref_hint");
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
