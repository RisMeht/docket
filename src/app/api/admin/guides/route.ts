import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminEmail, requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { NOMINATION_REASONS, guideFromJson, guideSinceFromJson, guideTierFromJson, monthKey, readPoll, writePoll } from "@/lib/guide";
import { guidePicks } from "@/lib/guide-picks";
import { referralFromJson } from "@/lib/referral";
import { z } from "zod";
import { audit } from "@/lib/admin-tables";

/** Guides at each tier, and who Docket recommends for each one. */
export async function GET() {
  try {
    await requireAdmin();
    const users = await prisma.user.findMany({
      where: { isActive: true, NOT: { passwordHash: { startsWith: "workspace:" } } },
      select: { id: true, name: true, email: true, createdAt: true, workspaceEmoji: true, lastActiveAt: true, totalOpens: true, totalActiveMinutes: true, loginCount: true, _count: { select: { activityDays: true } } },
    });
    const since = new Date(Date.now() - 14 * 86400_000).toISOString().slice(0, 10);
    const recentRows = await prisma.userActivityDay.groupBy({ by: ["userId"], where: { day: { gte: since } }, _count: { _all: true } });
    const recent = new Map(recentRows.map((r) => [r.userId, r._count._all]));
    const reports = await prisma.bugReport.findMany({ where: { message: { startsWith: "[Guide]" } }, select: { userId: true, resolvedAt: true } });
    const ideas = new Map<string, { n: number; open: number }>();
    for (const r of reports) {
      const cur = ideas.get(r.userId) ?? { n: 0, open: 0 };
      cur.n++;
      if (!r.resolvedAt) cur.open++;
      ideas.set(r.userId, cur);
    }
    // The admin's own account isn't ranked: Rishaan sits next to the OGs.
    const people = users.filter((u) => !isAdminEmail(u.email));
    const row = (u: (typeof users)[number]) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      tier: guideTierFromJson(u.workspaceEmoji),
      since: guideSinceFromJson(u.workspaceEmoji),
      tierSince: guideFromJson(u.workspaceEmoji)?.tierSince ?? guideSinceFromJson(u.workspaceEmoji),
      joined: u.createdAt,
      lastActiveAt: u.lastActiveAt,
      days: u._count.activityDays,
      recent: recent.get(u.id) ?? 0,
      hours: Math.round(u.totalActiveMinutes / 60),
      opens: u.totalOpens,
      ideas: ideas.get(u.id) ?? { n: 0, open: 0 },
      invites: referralFromJson(u.workspaceEmoji).paid ?? 0,
      chests: guideFromJson(u.workspaceEmoji)?.chests ?? 0,
      lastChest: guideFromJson(u.workspaceEmoji)?.chest?.week ?? null,
    });
    const rows = new Map(people.map((u) => [u.id, row(u)]));
    const all = [...rows.values()];
    const guides = all.filter((r) => r.tier).sort((a, b) => b.days - a.days);
    const picks = guidePicks(
      all.map((r) => ({ id: r.id, joined: new Date(r.joined), days: r.days, recent: r.recent, minutes: (r.hours ?? 0) * 60, opens: r.opens, tier: r.tier, invites: r.invites, chests: r.chests })),
      guides.filter((g) => g.tier === "og").length,
    );
    const withReason = (ps: { id: string; score: number; reason: string }[]) => ps.map((p) => ({ ...rows.get(p.id)!, score: Math.round(p.score), reason: p.reason }));
    // Rising nominations from Guides, this month and last.
    const months = new Set([monthKey(), monthKey(new Date(Date.now() - 31 * 86400_000))]);
    const noms = new Map<string, { by: string; reason: string; at: string }[]>();
    for (const u of users) {
      const n = guideFromJson(u.workspaceEmoji)?.nominations;
      if (!n || !months.has(n.month)) continue;
      for (const x of n.to) {
        const list = noms.get(x.id) ?? [];
        list.push({ by: u.name, reason: NOMINATION_REASONS[x.reason] ?? "", at: x.at });
        noms.set(x.id, list);
      }
    }
    const nominations = [...noms.entries()]
      .map(([id, by]) => (rows.get(id) ? { ...rows.get(id)!, by } : null))
      .filter((x): x is NonNullable<typeof x> => !!x && !x.tier)
      .sort((a, b) => b.by.length - a.by.length);
    const shouts = users
      .map((u) => ({ id: u.id, name: u.name, g: guideFromJson(u.workspaceEmoji) }))
      .filter((x) => x.g?.shout && Date.now() - new Date(x.g.shout.at).getTime() < 8 * 86400_000)
      .map((x) => ({ userId: x.id, name: x.name, text: x.g!.shout!.text, at: x.g!.shout!.at }));
    const poll = await readPoll();
    const tally = poll ? poll.options.map((_, i) => Object.values(poll.votes).filter((v) => v === i).length) : [];
    return NextResponse.json({
      guides,
      picks: { rising: withReason(picks.rising), guide: withReason(picks.guide), og: withReason(picks.og) },
      ogOpen: picks.ogOpen,
      nominations,
      shouts,
      poll: poll ? { question: poll.question, options: poll.options, open: poll.open, tally, createdAt: poll.createdAt } : null,
    });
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
      const guides = (await prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"guide"' } }, select: { id: true, workspaceEmoji: true } })).filter((g) => {
        const t = guideTierFromJson(g.workspaceEmoji);
        return t && t !== "rising";
      });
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
