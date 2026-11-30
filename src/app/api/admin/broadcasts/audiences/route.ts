import { NextRequest, NextResponse } from "next/server";
import { audienceIds } from "@/lib/admin-messaging";
import { parseRule } from "@/lib/audience-rules";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { audience, SEGMENTS } from "@/lib/email-audience";

let cache: { at: number; counts: Record<string, number> } | null = null;

/** How many students each audience reaches right now (cached a minute). */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    // One audience on demand: the composer's live "reaches N" for a rule.
    const spec = request.nextUrl.searchParams.get("spec");
    if (spec) {
      if (spec.startsWith("rule:") && !parseRule(spec)) return jsonError("That audience isn't valid", 422);
      return NextResponse.json({ count: (await audienceIds(spec)).size });
    }
    if (!cache || Date.now() - cache.at > 60_000) {
      const counts: Record<string, number> = {};
      for (const seg of SEGMENTS) {
        if (seg === "users") continue;
        counts[seg] = (await audience(seg)).length;
      }
      cache = { at: Date.now(), counts };
    }
    return NextResponse.json({ counts: cache.counts });
  } catch (err) {
    return handleApiError(err);
  }
}
