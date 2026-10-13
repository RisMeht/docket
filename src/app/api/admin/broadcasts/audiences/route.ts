import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audience, SEGMENTS } from "@/lib/email-audience";

let cache: { at: number; counts: Record<string, number> } | null = null;

/** How many students each audience reaches right now (cached a minute). */
export async function GET() {
  try {
    await requireAdmin();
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
