import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { claimReferral } from "@/lib/referral";

/** Called once after sign-up when the invite cookie is there. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const code = request.cookies.get("docket_ref")?.value ?? "";
    const problem = code ? await claimReferral(user.id, code) : "No invite";
    const res = NextResponse.json({ ok: !problem, problem });
    res.cookies.delete("docket_ref");
    res.cookies.delete("docket_ref_hint");
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
