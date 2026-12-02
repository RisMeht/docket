import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { publicProfile } from "@/lib/friends";
import { hit, tooMany } from "@/lib/rate-limit";

/** Someone's profile (?id=), for people you share a league or a friendship
 * with. First name and last initial only, never an email. */
export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    if ((await getSession())?.via) return jsonError("Profiles are only for your own workspace", 403);
    const limit = await hit(`profile:${user.id}`, 120, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const id = (request.nextUrl.searchParams.get("id") ?? "").slice(0, 64);
    const profile = id ? await publicProfile(user.id, id) : null;
    if (!profile) return jsonError("We couldn't find them", 404);
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}
