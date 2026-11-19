import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { KUDOS_GEMS, KUDOS_MESSAGES, TIERS, asTier, guideFromJson, isoWeek, readPoll, shoutProblem, updateGuide, writePoll } from "@/lib/guide";
import { grantGems } from "@/lib/rewards/server";
import { groupFor } from "@/lib/rewards/league";
import { displayName } from "@/lib/rewards/league-rules";
import { hasPush, sendPush } from "@/lib/push";

async function guideUser() {
  const user = await requireUser();
  if ((await getSession())?.via) return null;
  const g = guideFromJson(user.workspaceEmoji);
  if (!g) return null;
  const tier = asTier(g.tier);
  return { user, g, tier, powers: TIERS[tier] };
}

/** The Guide dashboard's data. */
export async function GET() {
  try {
    const me = await guideUser();
    if (!me) return jsonError("Only Docket Guides can open this", 403);
    const { user, g, tier, powers } = me;
    const week = isoWeek();
    const given = g.kudos?.week === week ? g.kudos.to : [];
    const group = await groupFor(user.id).catch(() => null);
    const others = (group?.members ?? []).filter((m) => m.userId !== user.id);
    const ideas = await prisma.bugReport.count({ where: { userId: user.id, message: { startsWith: "[Guide]" } } });
    const poll = await readPoll();
    const myVote = poll ? (poll.votes[user.id] ?? null) : null;
    const tally = poll ? poll.options.map((_, i) => Object.values(poll.votes).filter((v) => v === i).length) : [];
    return NextResponse.json({
      since: g.since,
      tier,
      tierSince: g.tierSince ?? g.since,
      canShout: powers.shout,
      canVote: powers.vote,
      week,
      stipend: { claimed: g.stipendWeek === week, amount: powers.stipend },
      kudos: { left: Math.max(0, powers.kudos - given.length), per: powers.kudos, gems: KUDOS_GEMS, given, total: g.kudosGiven ?? 0, messages: KUDOS_MESSAGES, group: others },
      shout: g.shout?.week === week ? g.shout.text : null,
      ideas,
      poll: poll ? { id: poll.id, question: poll.question, options: poll.options, open: poll.open, myVote, tally: myVote !== null || !poll.open ? tally : null, voters: Object.keys(poll.votes).length } : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("stipend") }),
  z.object({ action: z.literal("kudos"), to: z.string().min(1).max(40), message: z.number().int().min(0).max(KUDOS_MESSAGES.length - 1) }),
  z.object({ action: z.literal("shout"), text: z.string().max(200) }),
  z.object({ action: z.literal("vote"), option: z.number().int().min(0).max(9) }),
]);

export async function POST(request: Request) {
  try {
    const me = await guideUser();
    if (!me) return jsonError("Only Docket Guides can do this", 403);
    const { user, powers } = me;
    const body = schema.parse(await request.json());
    const week = isoWeek();

    if (body.action === "stipend") {
      let ok = false;
      await updateGuide(user.id, (g) => {
        if (g.stipendWeek === week) return g;
        ok = true;
        return { ...g, stipendWeek: week };
      });
      if (!ok) return jsonError("Already claimed this week", 409);
      await grantGems(user.id, powers.stipend);
      return NextResponse.json({ ok: true, gems: powers.stipend });
    }

    if (body.action === "kudos") {
      if (body.to === user.id) return jsonError("Kudos are for other people", 422);
      const group = await groupFor(user.id);
      if (!group?.members.some((m) => m.userId === body.to)) return jsonError("You can only give kudos to people in your league", 422);
      const target = await prisma.user.findUnique({ where: { id: body.to }, select: { id: true, isActive: true, passwordHash: true } });
      if (!target?.isActive || target.passwordHash.startsWith("workspace:")) return jsonError("Can't give kudos to that account", 422);
      let err: string | null = null;
      await updateGuide(user.id, (g) => {
        const given = g.kudos?.week === week ? g.kudos.to : [];
        if (given.length >= powers.kudos) err = "No kudos left this week";
        else if (given.includes(body.to)) err = "You already gave them kudos this week";
        if (err) return g;
        return { ...g, kudos: { week, to: [...given, body.to] }, kudosGiven: (g.kudosGiven ?? 0) + 1 };
      });
      if (err) return jsonError(err, 409);
      await grantGems(body.to, KUDOS_GEMS);
      const from = displayName(user.name);
      const text = `${KUDOS_MESSAGES[body.message]} (+${KUDOS_GEMS} gems)`;
      await prisma.adminNotification.create({ data: { userId: body.to, batchId: `kudos:${user.id}:${week}:${body.to}`, title: `Kudos from ${from}, ${powers === TIERS.og ? "an" : "a"} ${powers.name}`, body: text } });
      if (await hasPush(body.to)) await sendPush(body.to, { title: `Kudos from ${from}`, body: text, url: "/rewards", tag: `kudos-${user.id}` });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "shout") {
      if (!powers.shout) return jsonError("League shouts unlock when you become a Docket Guide", 403);
      const text = body.text.trim();
      if (!text) {
        await updateGuide(user.id, (g) => ({ ...g, shout: undefined }));
        return NextResponse.json({ ok: true });
      }
      const problem = shoutProblem(text);
      if (problem) return jsonError(problem, 422);
      await updateGuide(user.id, (g) => ({ ...g, shout: { week, text, at: new Date().toISOString() } }));
      return NextResponse.json({ ok: true });
    }

    // vote
    if (!powers.vote) return jsonError("Council votes unlock when you become a Docket Guide", 403);
    const poll = await readPoll();
    if (!poll || !poll.open) return jsonError("There's no open vote right now", 409);
    if (body.option >= poll.options.length) return jsonError("Pick one of the options", 422);
    poll.votes[user.id] = body.option;
    await writePoll(poll);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
