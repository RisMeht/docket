import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { guideSinceFromJson } from "@/lib/guide";

/** Current Guides, and the most loyal students who aren't Guides yet. */
export async function GET() {
  try {
    await requireAdmin();
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true, createdAt: true, workspaceEmoji: true, lastActiveAt: true, totalOpens: true, totalActiveMinutes: true, loginCount: true, _count: { select: { activityDays: true } } },
    });
    const reports = await prisma.bugReport.findMany({ where: { message: { startsWith: "[Guide]" } }, select: { userId: true, resolvedAt: true } });
    const ideas = new Map<string, { n: number; open: number }>();
    for (const r of reports) {
      const cur = ideas.get(r.userId) ?? { n: 0, open: 0 };
      cur.n++;
      if (!r.resolvedAt) cur.open++;
      ideas.set(r.userId, cur);
    }
    const row = (u: (typeof users)[number]) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      since: guideSinceFromJson(u.workspaceEmoji),
      joined: u.createdAt,
      lastActiveAt: u.lastActiveAt,
      days: u._count.activityDays,
      hours: Math.round(u.totalActiveMinutes / 60),
      opens: u.totalOpens,
      ideas: ideas.get(u.id) ?? { n: 0, open: 0 },
    });
    const guides = users.filter((u) => guideSinceFromJson(u.workspaceEmoji)).map(row);
    // Loyalty: days used counts most, then time spent, then opens.
    const candidates = users
      .filter((u) => !guideSinceFromJson(u.workspaceEmoji) && u._count.activityDays >= 3)
      .map((u) => ({ ...row(u), score: u._count.activityDays * 3 + u.totalActiveMinutes / 20 + u.totalOpens / 5 }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
    return NextResponse.json({ guides, candidates });
  } catch (err) {
    return handleApiError(err);
  }
}
