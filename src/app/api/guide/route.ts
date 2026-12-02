import { NextResponse } from "next/server";
import { z } from "zod";
import type { User } from "@prisma/client";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { flagKey, readMeta, splitLegacy } from "@/lib/feedback";
import {
  KUDOS_MESSAGES,
  NOMINATION_REASONS,
  OG_SEATS,
  SEASON_CHESTS,
  STREAK_STEPS,
  TIERS,
  seasonAt,
  standingFor,
  streakBoost,
  asTier,
  guideFromJson,
  guideTierFromJson,
  isoWeek,
  milestonesFor,
  missionsFor,
  monthKey,
  pathFor,
  readPoll,
  shoutProblem,
  updateGuide,
  writePoll,
  type GuideData,
} from "@/lib/guide";
import { grantFreezes, grantGems, grantItem, readState } from "@/lib/rewards/server";
import { MYSTERY_POOL, pickWeighted, itemById, RARITY } from "@/lib/rewards/catalog";
import { referralFromJson } from "@/lib/referral";
import { groupFor } from "@/lib/rewards/league";
import { displayName } from "@/lib/rewards/league-rules";
import { hasPush, sendPush } from "@/lib/push";

const DAY = 86_400_000;
const WEEK = 7 * DAY;

/** Whole weeks between two ISO week keys (Mondays). */
const weeksBetween = (from: string, to: string) => Math.round((new Date(to).getTime() - new Date(from).getTime()) / WEEK);

/** The chest streak as it stands: the run they'd extend by opening this
 * week's chest, and how many weeks since the last one. */
function streakNow(g: GuideData, week: string) {
  const last = g.chest?.week;
  const gap = last ? weeksBetween(last, week) : weeksBetween(isoWeekOf(g.tierSince ?? g.since), week) + 1;
  const current = last && gap <= 1 ? (g.chestStreak ?? 1) : 0;
  const claimed = last === week;
  const next = claimed ? current : current + 1;
  return { current, next, claimed, gap: claimed ? 0 : Math.max(0, gap) };
}
const isoWeekOf = (iso: string) => isoWeek(new Date(iso));

async function guideUser() {
  const user = await requireUser();
  if ((await getSession())?.via) return null;
  const g = guideFromJson(user.workspaceEmoji);
  if (!g) return null;
  const tier = asTier(g.tier);
  return { user, g, tier, powers: TIERS[tier] };
}

/** Everything the missions and the path are checked against. */
async function activity(user: User, g: GuideData) {
  const week = isoWeek();
  const since14 = new Date(Date.now() - 14 * DAY).toISOString().slice(0, 10);
  const [days, recent, thisWeek, ideaThisWeek, poll] = await Promise.all([
    prisma.userActivityDay.count({ where: { userId: user.id } }),
    prisma.userActivityDay.count({ where: { userId: user.id, day: { gte: since14 } } }),
    prisma.userActivityDay.count({ where: { userId: user.id, day: { gte: week } } }),
    prisma.bugReport.count({ where: { userId: user.id, createdAt: { gte: new Date(`${week}T00:00:00Z`) } } }),
    readPoll(),
  ]);
  const tier = asTier(g.tier);
  const kudosThisWeek = g.kudos?.week === week ? g.kudos.to.length : 0;
  const missions = missionsFor(tier, { activeThisWeek: thisWeek, kudosThisWeek, ideaThisWeek: ideaThisWeek > 0, votedThisWeek: !!poll && poll.votes[user.id] !== undefined, pollOpen: !!poll?.open });
  const age = Math.max(1, Math.ceil((Date.now() - user.createdAt.getTime()) / DAY));
  return { week, days, recent, age, missions, poll, done: missions.every((m) => m.have >= m.need) };
}

/** The Guide dashboard's data. */
export async function GET() {
  try {
    const me = await guideUser();
    if (!me) return jsonError("Only Docket Guides can open this", 403);
    const { user, g, tier, powers } = me;
    const a = await activity(user, g);
    const { week, poll } = a;
    const given = g.kudos?.week === week ? g.kudos.to : [];
    const month = monthKey();
    const nominated = g.nominations?.month === month ? g.nominations.to : [];

    const [group, ideaRows, guides] = await Promise.all([
      groupFor(user.id).catch(() => null),
      // Every report the student has sent counts. New ones are no longer
      // prefixed "[Guide]"; their kind and status live in the fb: flag.
      prisma.bugReport.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, message: true, createdAt: true, resolvedAt: true } }),
      prisma.user.findMany({ where: { workspaceEmoji: { contains: '"guide"' } }, select: { id: true, email: true, workspaceEmoji: true } }),
    ]);
    const others = (group?.members ?? []).filter((m) => m.userId !== user.id).map((m) => ({ userId: m.userId, name: m.name }));
    const guideIds = new Set(guides.filter((u) => guideTierFromJson(u.workspaceEmoji)).map((u) => u.id));
    // Member number: the order people became Guides.
    const order = guides
      .map((u) => ({ id: u.id, since: guideFromJson(u.workspaceEmoji)?.since ?? "" }))
      .filter((x) => x.since)
      .sort((x, y) => x.since.localeCompare(y.since) || x.id.localeCompare(y.id));
    const memberNo = order.findIndex((x) => x.id === user.id) + 1;
    // Rishaan sits next to the OGs, not in one of the seats.
    const ogTaken = guides.filter((u) => !isAdminEmail(u.email) && guideTierFromJson(u.workspaceEmoji) === "og").length;
    const flags = ideaRows.length ? await prisma.siteFlag.findMany({ where: { key: { in: ideaRows.map((r) => flagKey(r.id)) } } }).catch(() => []) : [];
    const flagFor = new Map(flags.map((f) => [f.key, f.value]));
    const isFixed = (r: (typeof ideaRows)[number]) => readMeta(flagFor.get(flagKey(r.id)), { ...r, pageUrl: null }).status === "fixed";
    const fixed = ideaRows.filter(isFixed).length;
    const weeksAsGuide = Math.floor((Date.now() - new Date(g.since).getTime()) / (7 * DAY));
    const myVote = poll ? (poll.votes[user.id] ?? null) : null;
    const tally = poll ? poll.options.map((_, i) => Object.values(poll.votes).filter((v) => v === i).length) : [];
    const named = nominated.filter((n) => !others.some((m) => m.userId === n.id)).map((n) => n.id);
    const giftedTo = g.gifts?.month === month ? g.gifts.to : [];
    const extra = await prisma.user.findMany({ where: { id: { in: [...new Set([...named, ...giftedTo])] } }, select: { id: true, name: true } });
    const names = new Map([...others.map((m) => [m.userId, m.name] as const), ...extra.map((u) => [u.id, displayName(u.name)] as const)]);
    const st = streakNow(g, week);
    const boost = streakBoost(st.next);
    const season = seasonAt();
    const seasonChests = season && g.season?.key === season.key ? g.season.chests : 0;

    return NextResponse.json({
      tier,
      since: g.since,
      tierSince: g.tierSince ?? g.since,
      memberNo,
      celebrate: g.celebrated !== tier,
      canShout: powers.shout,
      canVote: powers.vote,
      week,
      stipend: { claimed: g.stipendWeek === week, amount: powers.stipend },
      chest: { claimed: st.claimed, amount: Math.round(powers.chest * boost), base: powers.chest, ready: a.done },
      loot: { chance: powers.loot.chance, odds: powers.loot.odds },
      early: powers.early,
      streak: { current: st.current, next: st.next, boost, best: g.bestStreak ?? 0, steps: STREAK_STEPS },
      standing: { level: standingFor(st.gap), weeks: st.gap },
      season: season ? { name: season.name, item: season.item, ends: season.ends, chests: Math.min(seasonChests, SEASON_CHESTS), need: SEASON_CHESTS } : null,
      gifts: { per: powers.gifts, left: Math.max(0, powers.gifts - giftedTo.length), given: giftedTo.map((id) => names.get(id) ?? "A classmate"), total: g.gifted ?? 0 },
      missions: a.missions,
      path: pathFor(tier, { age: a.age, days: a.days, recent: a.recent, invites: referralFromJson(user.workspaceEmoji).paid ?? 0, chests: g.chests ?? 0 }),
      ogOpen: Math.max(0, OG_SEATS - ogTaken),
      kudos: { left: Math.max(0, powers.kudos - given.length), per: powers.kudos, gems: powers.kudosGems, given, total: g.kudosGiven ?? 0, messages: KUDOS_MESSAGES, group: others },
      nominate: {
        per: powers.nominations,
        left: Math.max(0, powers.nominations - nominated.length),
        reasons: NOMINATION_REASONS,
        given: nominated.map((n) => ({ id: n.id, name: names.get(n.id) ?? "A classmate", reason: NOMINATION_REASONS[n.reason] ?? "" })),
        group: others.filter((m) => !guideIds.has(m.userId)),
      },
      shout: g.shout?.week === week ? g.shout.text : null,
      ideas: ideaRows.length,
      ideaList: ideaRows.slice(0, 5).map((r) => ({ id: r.id, text: splitLegacy(r.message).text, at: r.createdAt, fixed: isFixed(r) })),
      stats: { days: a.days, kudosGiven: g.kudosGiven ?? 0, ideas: ideaRows.length, fixed, weeksAsGuide, chests: g.chests ?? 0, nominated: g.nominatedTotal ?? 0 },
      milestones: milestonesFor({ kudosGiven: g.kudosGiven ?? 0, ideas: ideaRows.length, fixed, chests: g.chests ?? 0, weeksAsGuide, nominated: g.nominatedTotal ?? 0, bestStreak: g.bestStreak ?? 0, gifted: g.gifted ?? 0 }),
      poll: poll ? { id: poll.id, question: poll.question, options: poll.options, open: poll.open, myVote, tally: myVote !== null || !poll.open ? tally : null, voters: Object.keys(poll.votes).length } : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("stipend") }),
  z.object({ action: z.literal("chest") }),
  z.object({ action: z.literal("celebrated") }),
  z.object({ action: z.literal("kudos"), to: z.string().min(1).max(40), message: z.number().int().min(0).max(KUDOS_MESSAGES.length - 1) }),
  z.object({ action: z.literal("nominate"), to: z.string().min(1).max(40), reason: z.number().int().min(0).max(NOMINATION_REASONS.length - 1) }),
  z.object({ action: z.literal("shout"), text: z.string().max(200) }),
  z.object({ action: z.literal("vote"), option: z.number().int().min(0).max(9) }),
  z.object({ action: z.literal("gift"), to: z.string().min(1).max(40) }),
]);

/** Anyone on Docket you can act on: not you, a real active student. */
async function canPick(userId: string, to: string): Promise<string | null> {
  if (to === userId) return "That's you";
  const t = await prisma.user.findUnique({ where: { id: to }, select: { isActive: true, passwordHash: true, workspaceGroupId: true } });
  if (!t?.isActive || t.passwordHash.startsWith("workspace:")) return "Can't pick that account";
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceGroupId: true } });
  if (me?.workspaceGroupId && me.workspaceGroupId === t.workspaceGroupId) return "That's your own account";
  return null;
}

export async function POST(request: Request) {
  try {
    const me = await guideUser();
    if (!me) return jsonError("Only Docket Guides can do this", 403);
    const { user, g, tier, powers } = me;
    const body = schema.parse(await request.json());
    const week = isoWeek();

    if (body.action === "celebrated") {
      await updateGuide(user.id, (x) => ({ ...x, celebrated: tier }));
      return NextResponse.json({ ok: true });
    }

    if (body.action === "stipend") {
      let ok = false;
      await updateGuide(user.id, (x) => {
        if (x.stipendWeek === week) return x;
        ok = true;
        return { ...x, stipendWeek: week };
      });
      if (!ok) return jsonError("Already claimed this week", 409);
      await grantGems(user.id, powers.stipend);
      return NextResponse.json({ ok: true, gems: powers.stipend });
    }

    if (body.action === "chest") {
      const a = await activity(user, g);
      if (!a.done) return jsonError("Finish all 3 missions first", 409);
      let ok = false;
      let gems = powers.chest;
      let seasonItem: string | null = null;
      const season = seasonAt();
      await updateGuide(user.id, (x) => {
        if (x.chest?.week === week) return x;
        ok = true;
        const streak = streakNow(x, week).next;
        gems = Math.round(powers.chest * streakBoost(streak));
        const sc = season ? (x.season?.key === season.key ? x.season.chests : 0) + 1 : 0;
        if (season && sc === SEASON_CHESTS) seasonItem = season.item;
        return { ...x, chest: { week }, chests: (x.chests ?? 0) + 1, chestStreak: streak, bestStreak: Math.max(x.bestStreak ?? 0, streak), ...(season ? { season: { key: season.key, chests: sc } } : {}) };
      });
      if (!ok) return jsonError("Already opened this week", 409);
      await grantGems(user.id, gems);
      if (seasonItem) await grantItem(user.id, seasonItem);
      // The loot roll: a chance at an item they don't own yet.
      let loot: { id: string; name: string; rarity: string } | null = null;
      if (Math.random() < powers.loot.chance) {
        const owned = new Set((await readState(user.id))?.unlocked ?? []);
        const pick = pickWeighted(MYSTERY_POOL().filter((i) => !owned.has(i.id)), powers.loot.odds, Math.random(), Math.random());
        if (pick && (await grantItem(user.id, pick.id))) loot = { id: pick.id, name: pick.name, rarity: RARITY[pick.rarity ?? "common"].label };
      }
      return NextResponse.json({ ok: true, gems, seasonItem: seasonItem ? itemById(seasonItem)?.name ?? null : null, loot });
    }

    if (body.action === "kudos") {
      const problem = await canPick(user.id, body.to);
      if (problem) return jsonError(problem, 422);
      let err: string | null = null;
      await updateGuide(user.id, (x) => {
        const given = x.kudos?.week === week ? x.kudos.to : [];
        if (given.length >= powers.kudos) err = "No kudos left this week";
        else if (given.includes(body.to)) err = "You already gave them kudos this week";
        if (err) return x;
        return { ...x, kudos: { week, to: [...given, body.to] }, kudosGiven: (x.kudosGiven ?? 0) + 1 };
      });
      if (err) return jsonError(err, 409);
      await grantGems(body.to, powers.kudosGems);
      const from = displayName(user.name);
      const text = `${KUDOS_MESSAGES[body.message]} (+${powers.kudosGems} gems)`;
      await prisma.adminNotification.create({ data: { userId: body.to, batchId: `kudos:${user.id}:${week}:${body.to}`, title: `Kudos from ${from}, ${tier === "og" ? "an" : "a"} ${powers.name}`, body: text } });
      if (await hasPush(body.to)) await sendPush(body.to, { title: `Kudos from ${from}`, body: text, url: "/rewards", tag: `kudos-${user.id}` });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "nominate") {
      if (!powers.nominations) return jsonError("Nominations unlock when you become a Docket Guide", 403);
      const problem = await canPick(user.id, body.to);
      if (problem) return jsonError(problem, 422);
      const target = await prisma.user.findUnique({ where: { id: body.to }, select: { workspaceEmoji: true } });
      if (guideTierFromJson(target?.workspaceEmoji)) return jsonError("They're already a Guide", 409);
      const month = monthKey();
      let err: string | null = null;
      await updateGuide(user.id, (x) => {
        const list = x.nominations?.month === month ? x.nominations.to : [];
        if (list.length >= powers.nominations) err = "No nominations left this month";
        else if (list.some((n) => n.id === body.to)) err = "You already nominated them";
        if (err) return x;
        return { ...x, nominations: { month, to: [...list, { id: body.to, reason: body.reason, at: new Date().toISOString() }] }, nominatedTotal: (x.nominatedTotal ?? 0) + 1 };
      });
      if (err) return jsonError(err, 409);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "gift") {
      if (!powers.gifts) return jsonError("Gifting freezes unlocks when you become a Docket Guide", 403);
      const problem = await canPick(user.id, body.to);
      if (problem) return jsonError(problem, 422);
      const month = monthKey();
      const left = (x: GuideData) => powers.gifts - (x.gifts?.month === month ? x.gifts.to.length : 0);
      if (left(g) <= 0) return jsonError("No gifts left this month", 409);
      const n = await grantFreezes(body.to, 1);
      if (!n) return jsonError("Their streak freezes are already full", 409);
      await updateGuide(user.id, (x) => {
        const to = x.gifts?.month === month ? x.gifts.to : [];
        return { ...x, gifts: { month, to: [...to, body.to] }, gifted: (x.gifted ?? 0) + 1 };
      });
      const from = displayName(user.name);
      const text = "A streak freeze, so one missed day won't break your streak.";
      await prisma.adminNotification.create({ data: { userId: body.to, batchId: `gift:${user.id}:${month}:${body.to}:${Date.now()}`, title: `${from}, ${tier === "og" ? "an" : "a"} ${powers.name}, sent you a gift`, body: text } });
      if (await hasPush(body.to)) await sendPush(body.to, { title: `A gift from ${from}`, body: text, url: "/rewards", tag: `gift-${user.id}` });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "shout") {
      if (!powers.shout) return jsonError("League shouts unlock when you become a Docket Guide", 403);
      const text = body.text.trim();
      if (!text) {
        await updateGuide(user.id, (x) => ({ ...x, shout: undefined }));
        return NextResponse.json({ ok: true });
      }
      const problem = shoutProblem(text);
      if (problem) return jsonError(problem, 422);
      await updateGuide(user.id, (x) => ({ ...x, shout: { week, text, at: new Date().toISOString() } }));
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

