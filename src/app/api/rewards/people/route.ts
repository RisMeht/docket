import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/rewards/league-rules";
import { hit, tooMany } from "@/lib/rate-limit";

/*
 * Find someone to send a gift to. First name and last initial only (what
 * league boards already show), 8 at most, classmates from your school
 * first, rate limited.
 */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const limit = await hit(`gift-people:${user.id}`, 80, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase();
    if (q.length < 2) return NextResponse.json({ people: [] });
    const rows = await prisma.user.findMany({
      where: { isActive: true, id: { not: user.id }, NOT: { passwordHash: { startsWith: "workspace:" } } },
      select: { id: true, name: true, email: true, workspaceGroupId: true },
    });
    const school = user.email.split("@")[1]?.toLowerCase() ?? "";
    const words = q.split(/\s+/);
    const people = rows
      .filter((r) => !(user.workspaceGroupId && r.workspaceGroupId === user.workspaceGroupId))
      .filter((r) => {
        const parts = (r.name ?? "").toLowerCase().split(/\s+/).filter(Boolean);
        return words.every((w) => parts.some((p) => p.startsWith(w)));
      })
      .map((r) => ({ userId: r.id, name: displayName(r.name), same: r.email.toLowerCase().endsWith(`@${school}`) }))
      .sort((a, b) => Number(b.same) - Number(a.same) || a.name.localeCompare(b.name))
      .slice(0, 8)
      .map((p) => ({ userId: p.userId, name: p.name }));
    return NextResponse.json({ people });
  } catch (err) {
    return handleApiError(err);
  }
}
