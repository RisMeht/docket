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
import { grantGems, readState, serverProgress, spendGems } from "@/lib/rewards/server";
import { leagueXpForWeek, type Progress } from "@/lib/rewards/engine";
import { BUDDY_MILESTONES, FRIEND_LIMIT, GEM_GIFT, PENDING_LIMIT, RACE, buddyStreak, giftProblem, giftRoom, ledgerFor, nudgeById, overDailyCap, type GiftLedger, type NudgeId, friendQuest, nextMilestone, pairKey, racePayout, raceStatus, unpaidMilestones, workDoneSince, type Race } from "@/lib/friends-rules";
import { collectionScore, itemById } from "@/lib/rewards/catalog";
import { blocked } from "@/lib/chat";
import { LEAGUES } from "@/lib/rewards/engine";
import { boardRow } from "@/lib/rewards/league";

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
  /** Which nudge each side last sent (the day is in cheers). */
  nudges?: Record<string, NudgeId>;
  /** Gems each side sent the other this week (Monday, UTC). */
  gems?: { week: string; sent: Record<string, number> };
  /** Mondays (yyyy-mm-dd) whose friend quest was paid. */
  quests?: string[];
  /** The current (or last) friend race. */
  race?: Race | null;
  /** Wins per side, all time. */
  raceWins?: Record<string, number>;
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
  if (await blocked(me, them)) return { problem: "We couldn't find them" };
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

/** One nudge per friend per day: a fixed, kind line, never free text. */
export async function cheer(me: string, them: string, kind?: NudgeId): Promise<string | null> {
  const p = await pairOf(me, them);
  if (p?.status !== "friends") return "You're not friends yet";
  const tz = (await prisma.user.findUnique({ where: { id: me }, select: { timezone: true } }))?.timezone ?? "America/New_York";
  const today = todayIn(tz);
  if (p.cheers?.[me] === today) return "You already sent them one today";
  const n = nudgeById(kind);
  await save({ ...p, cheers: { ...(p.cheers ?? {}), [me]: today }, nudges: { ...(p.nudges ?? {}), [me]: n.id } });
  await notify(them, n.title(await nameOf(me)), n.body, `cheer:${me}:${them}:${today}`);
  return null;
}

/* ------------------------------------------------------------ Gem gifts */

const giftWeek = () => DateTime.utc().startOf("week").toISODate()!;
const ledgerKey = (id: string) => `gemgift:${id}`;
async function ledgerOf(id: string, week: string): Promise<GiftLedger> {
  const row = await prisma.siteFlag.findUnique({ where: { key: ledgerKey(id) } }).catch(() => null);
  try {
    return ledgerFor(row ? (JSON.parse(row.value) as GiftLedger) : null, week);
  } catch {
    return ledgerFor(null, week);
  }
}
const saveLedger = (id: string, l: GiftLedger) => prisma.siteFlag.upsert({ where: { key: ledgerKey(id) }, create: { key: ledgerKey(id), value: JSON.stringify(l) }, update: { value: JSON.stringify(l) } });

/* Every transfer is one SiteFlag row, `gemlog:<sender>:<their day>:<stamp>`,
   holding { from, to, amount, at, ok }. Those rows are also what the daily
   cap counts: a gift is written first, then today's total is counted again,
   and if two sends at once went over, the later one is taken back out. */
export type GemTransfer = { from: string; to: string; amount: number; at: string; day: string; ok: boolean };
const logPrefix = (id: string, day: string) => `gemlog:${id}:${day}:`;
async function sentOn(id: string, day: string): Promise<number> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: logPrefix(id, day) } }, select: { value: true } }).catch(() => []);
  let n = 0;
  for (const r of rows) {
    try {
      n += Math.max(0, Number((JSON.parse(r.value) as GemTransfer).amount) || 0);
    } catch {}
  }
  return n;
}

/** Sends a friend some of your own gems, inside the daily cap. Every check
 * is here on the server; the sheet only shows them. */
export async function sendGems(me: string, them: string, amount: number): Promise<string | null> {
  if (me === them) return "You can only send gems to friends";
  const p = await pairOf(me, them);
  if (p?.status !== "friends") return "You can only send gems to friends";
  const tz = (await prisma.user.findUnique({ where: { id: me }, select: { timezone: true } }))?.timezone ?? "America/New_York";
  const week = giftWeek();
  const day = todayIn(tz);
  const [stored, theirs, sentToday] = await Promise.all([readState(me), ledgerOf(them, week), sentOn(me, day)]);
  if (!stored) return "Open Rewards first";
  const prog = await serverProgress(me, tz, stored);
  const room = giftRoom({ level: prog.level, since: p.since, today: day, sentToday, balance: prog.earned + prog.bonus - stored.spent });
  const problem = giftProblem(amount, room, theirs.got);
  if (problem) return problem;

  // Log first, then count again: the log is the cap.
  const at = new Date().toISOString();
  const key = `${logPrefix(me, day)}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const entry: GemTransfer = { from: me, to: them, amount, at, day, ok: false };
  await prisma.siteFlag.create({ data: { key, value: JSON.stringify(entry) } });
  const over = overDailyCap(await sentOn(me, day), amount);
  if (over) {
    await prisma.siteFlag.delete({ where: { key } }).catch(() => {});
    return over;
  }
  // Spending checks the balance again and never lets it go below zero.
  const spent = await spendGems(me, tz, amount);
  if (spent) {
    await prisma.siteFlag.delete({ where: { key } }).catch(() => {});
    return spent;
  }
  await saveLedger(them, { ...theirs, got: theirs.got + amount });
  await grantGems(them, amount);
  await prisma.siteFlag.update({ where: { key }, data: { value: JSON.stringify({ ...entry, ok: true }) } }).catch(() => {});
  await notify(them, `${await nameOf(me)} sent you ${amount} gems`, "A gift between friends. They're in your balance now.", `gems:${me}:${them}:${Date.now()}`);
  return null;
}

/* ------------------------------------------------------------- Profiles */

export type PublicProfile = {
  userId: string;
  name: string;
  you: boolean;
  relation: "you" | "friends" | "sent" | "invited" | "none";
  /** Off when they turned Rewards off: only the name shows. */
  shown: boolean;
  level: number;
  levelTitle: string | null;
  streak: number;
  league: { tier: number; name: string; xp: number } | null;
  items: number;
  /** Weeks they finished in the global top three. */
  wins: { week: string; rank: number }[];
  look: { icon: string | null; frame: string | null; banner: string | null; namestyle: string | null; pet: string | null; title: string | null; avatar?: AvatarConfig | null };
};

/** Someone's profile, as friends and their league see them. Only people you
 * share a league board or a friendship with, never by search alone. */
export async function publicProfile(viewer: string, id: string): Promise<PublicProfile | null> {
  const u = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, timezone: true, isActive: true, passwordHash: true } });
  if (!u?.isActive || u.passwordHash.startsWith("workspace:")) return null;
  const [pair, board, state] = await Promise.all([id === viewer ? null : pairOf(viewer, id), boardRow(id), readState(id).catch(() => null)]);
  const relation: PublicProfile["relation"] = id === viewer ? "you" : pair?.status === "friends" ? "friends" : pair ? (pair.from === viewer ? "sent" : "invited") : "none";
  if (relation === "none" && !board) return null;
  const shown = !!state && state.prefs.enabled !== false;
  const p = shown ? await progressOf(id, u.timezone) : null;
  const eq = state?.equipped;
  return {
    userId: id,
    name: displayName(u.name),
    you: id === viewer,
    relation,
    shown,
    level: p?.level ?? 1,
    levelTitle: p?.levelTitle ?? null,
    streak: p?.streak ?? 0,
    league: shown && board ? { tier: board.tier, name: LEAGUES[board.tier]?.name ?? "", xp: board.xp } : null,
    items: shown ? new Set(state?.unlocked ?? []).size : 0,
    wins: shown ? (state?.prefs.globalWins ?? []) : [],
    look: shown && eq ? { icon: eq.icon, frame: eq.frame, banner: eq.banner, namestyle: eq.namestyle, pet: eq.pet, title: eq.title ? (itemById(eq.title)?.name ?? null) : null, avatar: shownAvatar(state?.prefs) } : { icon: null, frame: null, banner: null, namestyle: null, pet: null, title: null },
  };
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
  /** The nudge they sent you today, if any. */
  nudgedYou: string | null;
  /** Gems you can still send them today, why not when it's 0, and today's room before your balance. */
  gift: { left: number; why: string | null; today: number };
  /** This week's shared goal with this friend. */
  quest: ReturnType<typeof friendQuest>;
  /** The race with this friend, if any (counts are mine / theirs). */
  race: { phase: "sent" | "invited" | "on" | "done"; goal: number; mine: number; theirs: number; endsAt: string | null; won: boolean | null; gems: number; at: string } | null;
  /** Race wins: mine / theirs. */
  wins: { mine: number; theirs: number };
  /** Their collection score and pieces, for the friends leaderboard. */
  collection: { score: number; items: number };
};
export type FriendsOverview = {
  friends: FriendCard[];
  incoming: { userId: string; name: string; at: string }[];
  outgoing: { userId: string; name: string; at: string }[];
  /** You, ranked against your friends by this week's league XP. */
  me: { weekXp: number; streak: number; collection: { score: number; items: number } };
  limit: number;
  milestones: typeof BUDDY_MILESTONES;
  /** Gem gifts: quick picks, what you've sent today and the daily cap. */
  gems: { amounts: readonly number[]; sentToday: number; cap: number };
  /** Buddy milestones paid on this visit, for a celebration. */
  paidNow: { name: string; days: number; gems: number; quest?: boolean; race?: boolean }[];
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
  const [myState, sentToday] = await Promise.all([readState(userId).catch(() => null), sentOn(userId, today)]);
  const balance = mine && myState ? mine.earned + mine.bonus - myState.spent : 0;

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

    // The friend race: settle it once it's over (pay both, once).
    let race: FriendCard["race"] = null;
    let wins = { mine: p.raceWins?.[userId] ?? 0, theirs: p.raceWins?.[id] ?? 0 };
    if (p.race) {
      const now = new Date().toISOString();
      const st = raceStatus(p.race, { id: userId, events: mine?.events ?? [] }, { id, events: theirs?.events ?? [] }, now);
      if (st.phase === "invite") race = { phase: p.race.from === userId ? "sent" : "invited", goal: p.race.goal, mine: 0, theirs: 0, endsAt: null, won: null, gems: 0, at: p.race.at };
      else if (st.phase === "on") race = { phase: "on", goal: p.race.goal, mine: st.counts[userId], theirs: st.counts[id], endsAt: st.endsAt, won: null, gems: 0, at: p.race.at };
      else if (st.phase === "done") {
        const result = p.race.result ?? { winner: st.winner, counts: st.counts, at: now };
        const pay = racePayout(result.winner, result.counts);
        if (!p.race.paid) {
          const fresh = await pairOf(p.a, p.b);
          if (fresh?.race && !fresh.race.paid && fresh.race.at === p.race.at) {
            const raceWins = { ...(fresh.raceWins ?? {}) };
            if (result.winner) raceWins[result.winner] = (raceWins[result.winner] ?? 0) + 1;
            await save({ ...fresh, race: { ...fresh.race, paid: true, result }, raceWins });
            wins = { mine: raceWins[userId] ?? 0, theirs: raceWins[id] ?? 0 };
            if (pay[userId]) await grantGems(userId, pay[userId]);
            if (pay[id]) await grantGems(id, pay[id]);
            if (pay[userId]) paidNow.push({ name: displayName(u.name), days: 0, gems: pay[userId], race: true });
            const me = await nameOf(userId);
            await notify(id, result.winner === id ? `You won the race against ${me}` : result.winner ? `${me} won your race` : `Your race with ${me} was a tie`, pay[id] ? `You got ${pay[id]} gems.` : "Start another one any time.", `race:${p.a}:${p.b}:${p.race.at}`);
          }
        }
        race = { phase: "done", goal: p.race.goal, mine: result.counts[userId] ?? 0, theirs: result.counts[id] ?? 0, endsAt: p.race.end ?? null, won: result.winner === null ? null : result.winner === userId, gems: pay[userId] ?? 0, at: p.race.at };
      }
    }

    friends.push({
      race,
      wins,
      collection: { score: collectionScore(state?.unlocked ?? []), items: new Set(state?.unlocked ?? []).size },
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
      nudgedYou: p.cheers?.[id] === today ? nudgeById(p.nudges?.[id]).label : null,
      gift: giftRoom({ level: mine?.level ?? 1, since: p.since, today, sentToday, balance }),
    });
  }
  friends.sort((x, y) => y.buddy.streak - x.buddy.streak || y.weekXp - x.weekXp || x.name.localeCompare(y.name));
  return {
    friends,
    incoming,
    outgoing,
    me: { weekXp: mine ? leagueXpForWeek(mine.events, monday) : 0, streak: mine?.streak ?? 0, collection: { score: collectionScore(myState?.unlocked ?? []), items: new Set(myState?.unlocked ?? []).size } },
    gems: { amounts: GEM_GIFT.amounts, sentToday, cap: GEM_GIFT.perDay },
    limit: FRIEND_LIMIT,
    milestones: BUDDY_MILESTONES,
    paidNow,
  };
}

/** Challenge a friend to a race, answer one, or call one off. */
export async function raceAction(me: string, them: string, action: "start" | "accept" | "decline" | "cancel", goal?: number): Promise<string | null> {
  const p = await pairOf(me, them);
  if (!p || p.status !== "friends") return "You can only race friends";
  const now = new Date().toISOString();
  const cur = p.race;
  const st = cur ? raceStatus(cur, { id: me, events: [] }, { id: them, events: [] }, now) : null;
  const open = !!cur && !cur.paid && st?.phase !== "expired";
  if (action === "start") {
    if (open) return cur!.start ? "You're already racing" : "There's already a race waiting for an answer";
    const g = RACE.goals.includes(goal as (typeof RACE.goals)[number]) ? goal! : RACE.goals[1];
    await save({ ...p, race: { from: me, goal: g, at: now } });
    await notify(them, `${await nameOf(me)} challenged you to a race`, `First to finish ${g} things in ${RACE.days} days wins ${RACE.win} gems.`, `race-invite:${p.a}:${p.b}:${now}`);
    return null;
  }
  if (!cur || !open) return "There's no race to answer";
  if (action === "accept") {
    if (cur.from === me || cur.start) return "That race isn't waiting for you";
    const end = new Date(Date.now() + RACE.days * 86_400_000).toISOString();
    await save({ ...p, race: { ...cur, start: now, end } });
    await notify(them, `${await nameOf(me)} accepted your race`, `It's on: first to ${cur.goal} wins. Ends in ${RACE.days} days.`, `race-on:${p.a}:${p.b}:${cur.at}`);
    return null;
  }
  // decline (them) or cancel (you, before it starts)
  if (cur.start) return "A race can't be called off once it's started";
  await save({ ...p, race: null });
  return null;
}
