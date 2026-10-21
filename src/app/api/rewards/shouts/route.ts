import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { guideFromJson } from "@/lib/guide";
import { groupFor } from "@/lib/rewards/league";

/** Shouts from Docket Guides in your league group, this week. */
export async function GET() {
  try {
    const user = await requireUser();
    const group = await groupFor(user.id).catch(() => null);
    if (!group?.members.length) return NextResponse.json({ shouts: [] });
    const names = new Map(group.members.map((m) => [m.userId, m.name]));
    const users = await prisma.user.findMany({ where: { id: { in: [...names.keys()] }, workspaceEmoji: { contains: '"guide"' } }, select: { id: true, workspaceEmoji: true } });
    const weekStart = new Date(`${group.week}T00:00:00Z`).getTime() - 2 * 86400_000;
    const shouts = users
      .map((u) => ({ id: u.id, g: guideFromJson(u.workspaceEmoji) }))
      .filter((x) => x.g?.shout && new Date(x.g.shout.at).getTime() >= weekStart)
      .map((x) => ({ name: names.get(x.id) ?? "A Guide", text: x.g!.shout!.text, at: x.g!.shout!.at, you: x.id === user.id }));
    return NextResponse.json({ shouts }, { headers: { "Cache-Control": "private, max-age=120" } });
  } catch (err) {
    return handleApiError(err);
  }
}
