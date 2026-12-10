import { NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { sharedError, sharedUser } from "@/lib/shared/http";
import { searchPeople } from "@/lib/shared/service";

/** People I may share with: friends, and people at my school who keep
 * search on. Names only, never emails. */
export async function GET(request: Request) {
  try {
    const { user, res } = await sharedUser();
    if (!user) return res;
    const limit = await hit(`shared-search:${user.id}`, 120, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80);
    return NextResponse.json({ people: await searchPeople(user, q) });
  } catch (err) {
    return sharedError(err);
  }
}
