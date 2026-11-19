import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { guideFromJson, guideTierFromJson } from "@/lib/guide";
import { displayName } from "@/lib/rewards/league-rules";
import { hit, tooMany } from "@/lib/rate-limit";

/*
 * Guides find anyone on Docket by name, for kudos, gifts and nominations.
 * Only Guides can search, only first name and last initial come back (what
 * league boards already show), at most 8 at a time, and it's rate limited.
 * Classmates from your own school come first.
 */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    if (!guideFromJson(user.workspaceEmoji)) return jsonError("Only Docket Guides can do this", 403);
    const limit = await hit(`guide-people:${user.id}`, 120, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase();
    if (q.length < 2) return NextResponse.json({ people: [] });
    const rows = await prisma.user.findMany({
      where: { isActive: true, id: { not: user.id }, NOT: { passwordHash: { startsWith: "workspace:" } } },
      select: { id: true, name: true, email: true, workspaceEmoji: true, workspaceGroupId: true },
    });
    const school = user.email.split("@")[1]?.toLowerCase() ?? "";
    const words = q.split(/\s+/);
    const people = rows
      .filter((r) => !(user.workspaceGroupId && r.workspaceGroupId === user.workspaceGroupId))
      .filter((r) => {
        const parts = (r.name ?? "").toLowerCase().split(/\s+/).filter(Boolean);
        return words.every((w) => parts.some((p) => p.startsWith(w)));
      })
      .map((r) => ({ userId: r.id, name: displayName(r.name), guide: !!guideTierFromJson(r.workspaceEmoji), sameSchool: r.email.toLowerCase().endsWith(`@${school}`) }))
      .sort((a, b) => Number(b.sameSchool) - Number(a.sameSchool) || a.name.localeCompare(b.name))
      .slice(0, 8)
      .map(({ sameSchool: _s, ...p }) => (void _s, p));
    return NextResponse.json({ people });
  } catch (err) {
    return handleApiError(err);
  }
}
