import { shownAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
/*
 * Friends on Docket (server side).
 *
 * Each friendship is one row in SiteFlag, keyed by the two user ids in
 * order (pairKey), so either side reads and writes the same row and no
 * other settings can overwrite it. No schema change needed.
 *
 * You become friends by sending a request (search by name, or your invite
 * link), or automatically when someone joins with your invite. Friends see
 * each other's level, streak, this week's XP and look, can cheer each other
 * on once a day, and build a buddy streak (see friends-rules.ts) that pays
 * both of them gems at 3, 7, 14 and 30 days.
 */
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { hasPush, sendPush } from "@/lib/push";
import { displayName } from "@/lib/rewards/league-rules";
import { grantGems, readState, serverProgress } from "@/lib/rewards/server";
import { leagueXpForWeek, type Progress } from "@/lib/rewards/engine";
import { BUDDY_MILESTONES, FRIEND_LIMIT, PENDING_LIMIT, buddyStreak, friendQuest, nextMilestone, pairKey, unpaidMilestones, workDoneSince } from "@/lib/friends-rules";

export type Pair = {
  a: string;
  b: string;
  status: "pending" | "friends";
  /** Who sent the request. */
  from: string;
  at: string;
  /** yyyy-mm-dd the friendship started (buddy streaks count from here). */
  since?: string;
  /** Buddy milestones already paid (days). */
  paid?: number[];
  /** Last day each side cheered the other. */
  cheers?: Record<string, string>;
  /** Mondays (yyyy-mm-dd) whose friend quest was paid. */
  quests?: string[];
};

const read = (value: string): Pair | null => {
  try {
    const v = JSON.parse(value) as Pair;
    return v && v.a && v.b ? v : null;
  } catch {
    return null;
  }
};
const save = (p: Pair) => {
  const key = pairKey(p.a, p.b);
  const value = JSON.stringify(p);
  return prisma.siteFlag.upsert({ where: { key }, create: { key, value }, update: { value } });
};
const other = (p: Pair, me: string) => (p.a === me ? p.b : p.a);
const todayIn = (tz: string) => DateTime.now().setZone(tz).toISODate()!;

export async function pairsOf(userId: string): Promise<Pair[]> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: "friend:", contains: userId } } }).catch(() => []);
  return rows.map((r) => read(r.value)).filter((p): p is Pair => !!p && (p.a === userId || p.b === userId));
}
async function pairOf(a: string, b: string): Promise<Pair | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: pairKey(a, b) } }).catch(() => null);
  return row ? read(row.value) : null;
}

async function notify(userId: string, title: string, body: string, tag: string) {
  await prisma.adminNotification.create({ data: { userId, batchId: `friend:${tag}`, title, body } }).catch(() => {});
  if (await hasPush(userId).catch(() => false)) await sendPush(userId, { title, body, url: "/rewards?tab=invite", tag: `friend-${tag}` }).catch(() => {});
}
const nameOf = async (id: string) => displayName((await prisma.user.findUnique({ where: { id }, select: { name: true } }))?.name ?? null);

/** Makes two people friends straight away (used when an invite is claimed). */
export async function befriend(a: string, b: string): Promise<void> {
  if (a === b) return;
  const [x, y] = [a, b].sort();
  const have = await pairOf(x, y);
  if (have?.status === "friends") return;
  const u = await prisma.user.findUnique({ where: { id: b }, select: { timezone: true } });
  await save({ a: x, b: y, status: "friends", from: a, at: new Date().toISOString(), since: todayIn(u?.timezone ?? "America/New_York"), paid: [], cheers: {} });
}

/** Sends (or, if they already asked you, accepts) a friend request. */
export async function requestFriend(me: string, them: string): Promise<{ problem: string | null; status?: "sent" | "friends" }> {
  if (me === them) return { problem: "That's you" };
  const [u, mine] = await Promise.all([
    prisma.user.findUnique({ where: { id: them }, select: { isActive: true, passwordHash: true, workspaceGroupId: true } }),
    prisma.user.findUnique({ where: { id: me }, select: { workspaceGroupId: true, timezone: true } }),
  ]);
  if (!u?.isActive || u.passwordHash.startsWith("workspace:")) return { problem: "We couldn't find them" };
  if (u.workspaceGroupId && u.workspaceGroupId === mine?.workspaceGroupId) return { problem: "That's one of your own accounts" };
  const have = await pairOf(me, them);
  if (have?.status === "friends") return { problem: "You're already friends" };
  if (have?.status === "pending" && have.from === them) return respond(me, them, true);
  if (have?.status === "pending") return { problem: "Request already sent" };
  const pairs = await pairsOf(me);
  if (pairs.filter((p) => p.status === "friends").length >= FRIEND_LIMIT) return { problem: `You can have up to ${FRIEND_LIMIT} friends` };
  if (pairs.filter((p) => p.status === "pending" && p.from === me).length >= PENDING_LIMIT) return { problem: "You have a lot of requests waiting. Give them a moment" };
  const [a, b] = [me, them].sort();
  await save({ a, b, status: "pending", from: me, at: new Date().toISOString() });
  await notify(them, `${await nameOf(me)} wants to be friends`, "Accept in Rewards to see each other's streaks and start a buddy streak.", `req:${me}:${them}`);
  return { problem: null, status: "sent" };
}

export async function respond(me: string, them: string, accept: boolean): Promise<{ problem: string | null; status?: "friends" }> {
  const p = await pairOf(me, them);
  if (!p || p.status !== "pending" || p.from !== them) return { problem: "That request isn't there anymore" };
  if (!accept) {
    await prisma.siteFlag.deleteMany({ where: { key: pairKey(me, them) } });
    return { problem: null };
  }
  const mine = await prisma.user.findUnique({ where: { id: me }, select: { timezone: true } });
  await save({ ...p, status: "friends", since: todayIn(mine?.timezone ?? "America/New_York"), paid: [], cheers: {} });
  await notify(them, `${await nameOf(me)} accepted your friend request`, "Get something done on the same days to grow a buddy streak.", `acc:${me}:${them}`);
  return { problem: null, status: "friends" };
}

/** Unfriend, or cancel a request you sent. */
export async function removeFriend(me: string, them: string): Promise<void> {
  const p = await pairOf(me, them);
  if (p) await prisma.siteFlag.deleteMany({ where: { key: pairKey(me, them) } });
}

/** One cheer per friend per day: a little "go on, you've got this". */
export async function cheer(me: string, them: string): Promise<string | null> {
  const p = await pairOf(me, them);
  if (p?.status !== "friends") return "You're not friends yet";
  const tz = (await prisma.user.findUnique({ where: { id: me }, select: { timezone: true } }))?.timezone ?? "America/New_York";
  const today = todayIn(tz);
  if (p.cheers?.[me] === today) return "You already cheered them today";
  await save({ ...p, cheers: { ...(p.cheers ?? {}), [me]: today } });
  await notify(them, `${await nameOf(me)} is cheering you on`, "Finish something today to keep your buddy streak going.", `cheer:${me}:${them}:${today}`);
  return null;
}

/* ------------------------------------------------------------- Overview */

// A friend's progress is the costliest part (it reads their assignments),
// so it's kept for a few minutes per server instance.
const cache = new Map<string, { at: number; p: Progress | null; level: number }>();
async function progressOf(userId: string, tz: string): Promise<Progress | null> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.p;
  const stored = await readState(userId).catch(() => null);
  const p = stored && stored.prefs.enabled !== false ? await serverProgress(userId, tz, stored).catch(() => null) : null;
  cache.set(userId, { at: Date.now(), p, level: p?.level ?? 1 });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return p;
}

export type FriendCard = {
  userId: string;
  name: string;
  level: number;
  streak: number;
  weekXp: number;
  doneToday: boolean;
  look: { icon: string | null; frame: string | null; banner: string | null; namestyle: string | null; pet: string | null; avatar?: AvatarConfig | null };
  buddy: { streak: number; best: number; you: boolean; them: boolean; next: { days: number; gems: number } | null };
  cheered: boolean;
  cheeredYou: boolean;
  /** This week's shared goal with this friend. */
  quest: ReturnType<typeof friendQuest>;
};
export type FriendsOverview = {
  friends: FriendCard[];
  incoming: { userId: string; name: string; at: string }[];
  outgoing: { userId: string; name: string; at: string }[];
  /** You, ranked against your friends by this week's league XP. */
  me: { weekXp: number; streak: number };
  limit: number;
  milestones: typeof BUDDY_MILESTONES;
  /** Buddy milestones paid on this visit, for a celebration. */
  paidNow: { name: string; days: number; gems: number; quest?: boolean }[];
};

export async function overview(userId: string): Promise<FriendsOverview> {
  const meRow = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  const tz = meRow?.timezone ?? "America/New_York";
  const today = todayIn(tz);
  const monday = DateTime.now().setZone(tz).startOf("week").toISODate()!;
  const pairs = await pairsOf(userId);
  const ids = [...new Set(pairs.map((p) => other(p, userId)))];
  const users = await prisma.user.findMany({ where: { id: { in: ids }, isActive: true }, select: { id: true, name: true, timezone: true } });
  const byId = new Map(users.map((u) => [u.id, u]));

  // Mine fresh, theirs from the short cache.
  cache.delete(userId);
  const mine = await progressOf(userId, tz);
  const myDays = { active: new Set(mine?.activeDays ?? []), held: new Set(mine?.heldDays ?? []) };
  const myWork = mine ? workDoneSince(mine.events, monday) : 0;

  const incoming = pairs.filter((p) => p.status === "pending" && p.from !== userId && byId.has(p.from)).map((p) => ({ userId: p.from, name: displayName(byId.get(p.from)!.name), at: p.at }));
  const outgoing = pairs.filter((p) => p.status === "pending" && p.from === userId && byId.has(other(p, userId))).map((p) => ({ userId: other(p, userId), name: displayName(byId.get(other(p, userId))!.name), at: p.at }));

  const paidNow: FriendsOverview["paidNow"] = [];
  const friends: FriendCard[] = [];
  for (const p of pairs.filter((x) => x.status === "friends")) {
    const id = other(p, userId);
    const u = byId.get(id);
    if (!u) continue;
    const [theirs, state] = await Promise.all([progressOf(id, u.timezone), readState(id).catch(() => null)]);
    const days = { active: new Set(theirs?.activeDays ?? []), held: new Set(theirs?.heldDays ?? []) };
    const b = buddyStreak(myDays, days, p.since ?? today, today);

    // Pay buddy milestones once, to both. Mark first so two visits can't
    // both pay.
    const due = unpaidMilestones(b.best, p.paid ?? []);
    if (due.length) {
      const fresh = await pairOf(p.a, p.b);
      const already = fresh?.paid ?? [];
      const pay = due.filter((m) => !already.includes(m.days));
      if (fresh && pay.length) {
        await save({ ...fresh, paid: [...already, ...pay.map((m) => m.days)] });
        for (const m of pay) {
          await grantGems(userId, m.gems);
          await grantGems(id, m.gems);
          paidNow.push({ name: displayName(u.name), days: m.days, gems: m.gems });
          await notify(id, `${m.days} day buddy streak with ${await nameOf(userId)}`, `You both got ${m.gems} gems. Keep it going.`, `buddy:${p.a}:${p.b}:${m.days}`);
        }
      }
    }

    // This week's friend quest: pay you both once when it's done.
    let quest = friendQuest(myWork, theirs ? workDoneSince(theirs.events, monday) : 0, p.quests ?? [], monday);
    if (quest.complete && !quest.paid) {
      const fresh = await pairOf(p.a, p.b);
      if (fresh && !(fresh.quests ?? []).includes(monday)) {
        await save({ ...fresh, quests: [...(fresh.quests ?? []), monday].slice(-12) });
        await grantGems(userId, quest.gems);
        await grantGems(id, quest.gems);
        paidNow.push({ name: displayName(u.name), days: 0, gems: quest.gems, quest: true });
        await notify(id, `Friend quest done with ${await nameOf(userId)}`, `You finished ${quest.target} things together this week. You both got ${quest.gems} gems.`, `quest:${p.a}:${p.b}:${monday}`);
      }
      quest = { ...quest, paid: true };
    }

    friends.push({
      quest,
      userId: id,
      name: displayName(u.name),
      level: theirs?.level ?? 1,
      streak: theirs?.streak ?? 0,
      weekXp: theirs ? leagueXpForWeek(theirs.events, monday) : 0,
      doneToday: b.today.them,
      look: { icon: state?.equipped.icon ?? null, frame: state?.equipped.frame ?? null, banner: state?.equipped.banner ?? null, namestyle: state?.equipped.namestyle ?? null, pet: state?.equipped.pet ?? null, avatar: shownAvatar(state?.prefs) },
      buddy: { streak: b.streak, best: b.best, you: b.today.you, them: b.today.them, next: nextMilestone(b.streak) },
      cheered: p.cheers?.[userId] === today,
      cheeredYou: p.cheers?.[id] === today,
    });
  }
  friends.sort((x, y) => y.buddy.streak - x.buddy.streak || y.weekXp - x.weekXp || x.name.localeCompare(y.name));
  return {
    friends,
    incoming,
    outgoing,
    me: { weekXp: mine ? leagueXpForWeek(mine.events, monday) : 0, streak: mine?.streak ?? 0 },
    limit: FRIEND_LIMIT,
    milestones: BUDDY_MILESTONES,
    paidNow,
  };
}
