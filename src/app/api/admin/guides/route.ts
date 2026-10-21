import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { guideFromJson, guideSinceFromJson, readPoll, writePoll } from "@/lib/guide";
import { z } from "zod";
import { audit } from "@/lib/admin-tables";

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
    const shouts = users
      .map((u) => ({ id: u.id, name: u.name, g: guideFromJson(u.workspaceEmoji) }))
      .filter((x) => x.g?.shout && Date.now() - new Date(x.g.shout.at).getTime() < 8 * 86400_000)
      .map((x) => ({ userId: x.id, name: x.name, text: x.g!.shout!.text, at: x.g!.shout!.at }));
    const poll = await readPoll();
    const tally = poll ? poll.options.map((_, i) => Object.values(poll.votes).filter((v) => v === i).length) : [];
    return NextResponse.json({ guides, candidates, shouts, poll: poll ? { question: poll.question, options: poll.options, open: poll.open, tally, createdAt: poll.createdAt } : null });
  } catch (err) {
    return handleApiError(err);
  }
}

const pollSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("poll-create"), question: z.string().trim().min(3).max(160), options: z.array(z.string().trim().min(1).max(80)).min(2).max(6) }),
  z.object({ action: z.literal("poll-close") }),
  z.object({ action: z.literal("poll-delete") }),
]);

/** The Guide Council vote: start one, close it, or remove it. */
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = pollSchema.parse(await request.json());
    if (body.action === "poll-create") {
      await writePoll({ id: String(Date.now()), question: body.question, options: body.options, votes: {}, open: true, createdAt: new Date().toISOString() });
      const guides = await prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"guide"' } }, select: { id: true } });
      if (guides.length) await prisma.adminNotification.createMany({ data: guides.map((g) => ({ userId: g.id, batchId: `poll:${Date.now()}`, title: "New Guide Council vote", body: body.question })) });
      await audit("poll_create", null, body.question);
    } else if (body.action === "poll-close") {
      const poll = await readPoll();
      if (poll) await writePoll({ ...poll, open: false });
      await audit("poll_close", null);
    } else {
      await writePoll(null);
      await audit("poll_delete", null);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
