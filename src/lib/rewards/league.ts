import { shownAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
import { DateTime } from "luxon";
import { guideTierFromJson, type GuideTier } from "@/lib/guide";
import { itemById } from "@/lib/rewards/catalog";
import { prisma } from "@/lib/prisma";
import { LEAGUES, LEAGUE_V2_WEEK, leagueMoves, leagueXpForWeek, leagueZones, type LeagueZone } from "@/lib/rewards/engine";
import { chooseGroup, displayName, groupSizeFor, prizeFor, settleWeek, sortForGrouping, snapTier, stepDown, stepUp, type LastWeek, type Prize } from "@/lib/rewards/league-rules";
import { grantFreezes, grantGems, grantItem, leagueOptOuts, readState, recordGlobalWin, serverProgress } from "@/lib/rewards/server";
import { CHAMPION_COSMETICS, globalPrizes, rankGlobal, topThree, weekIsOver, type GlobalPrize } from "@/lib/rewards/global-board";
import { readLeagueConfig } from "@/lib/rewards/league-config";

/* Weekly leagues, in the spirit of Duolingo's: students in the same tier are
   ranked by League XP for the week; the top move up, the bottom move down,
   and it resets every Monday. Everyone who has Canvas connected and used
   Docket in the past week is on the board by default (see
   syncLeagueMembers); a student can leave, and the board shows first name
   and last initial only. League XP only counts confirmed work (see
   leagueXpForWeek), so ticking things off half done gets you nowhere.
   One small table, created on demand like RewardState. */
const SQL = [
  `CREATE TABLE IF NOT EXISTS "RewardBoard" (
    "userId" TEXT NOT NULL,
    "week" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" INTEGER NOT NULL DEFAULT 0,
    "grp" INTEGER NOT NULL DEFAULT 0,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TEXT NOT NULL,
    PRIMARY KEY ("userId", "week")
  )`,
  `CREATE INDEX IF NOT EXISTS "RewardBoard_week_tier_grp_idx" ON "RewardBoard"("week", "tier", "grp")`,
];
let ready = false;
async function ensure() {
  if (ready) return;
  for (const s of SQL) await prisma.$executeRawUnsafe(s);
  ready = true;
}
const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

type Row = { userId: string; week: string; name: string; tier: number | bigint; grp: number | bigint; xp: number | bigint; updatedAt: string };
const num = (v: number | bigint) => Number(v);

async function rows(week: string, tier: number, grp: number) {
  return prisma.$queryRawUnsafe<Row[]>(
    `SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "tier" = ${ph(2)} AND "grp" = ${ph(3)} ORDER BY "xp" DESC, "updatedAt" ASC`,
    week,
    tier,
    grp
  );
}
async function mine(userId: string, week: string) {
  const r = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "userId" = ${ph(1)} AND "week" = ${ph(2)}`, userId, week);
  return r[0] ?? null;
}
/** Their most recent board row, from any week. */
async function latest(userId: string) {
  const r = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "userId" = ${ph(1)} ORDER BY "week" DESC LIMIT 1`, userId);
  return r[0] ?? null;
}

/** Lookups shared by everyone placed in one pass, so putting a whole school on
 * the board takes a handful of queries, not a handful per student. */
interface Pass {
  sizes: Map<string, Map<string, number>>;
  groups: Map<string, Row[]>;
}
const newPass = (): Pass => ({ sizes: new Map(), groups: new Map() });

async function sizesFor(pass: Pass, week: string) {
  let s = pass.sizes.get(week);
  if (!s) {
    const g = await prisma.$queryRawUnsafe<{ tier: number | bigint; grp: number | bigint; n: number | bigint }[]>(
      `SELECT "tier", "grp", COUNT(*) AS n FROM "RewardBoard" WHERE "week" = ${ph(1)} GROUP BY "tier", "grp"`,
      week
    );
    s = new Map(g.map((x) => [`${num(x.tier)}|${num(x.grp)}`, num(x.n)]));
    pass.sizes.set(week, s);
  }
  return s;
}
async function groupOf(pass: Pass, week: string, tier: number, grp: number) {
  const key = `${week}|${tier}|${grp}`;
  let g = pass.groups.get(key);
  if (!g) {
    g = await rows(week, tier, grp);
    pass.groups.set(key, g);
  }
  return g;
}

/** Puts one student on this week's board. If they finished last week in a
 * league, how that week ended decides their tier (the weekly rollover);
 * anyone who played before keeps their tier; everyone else starts in Bronze. */
async function placeInWeek(pass: Pass, u: { id: string; name: string | null }, week: string): Promise<{ tier: number; last: LastWeek | null }> {
  const lastWeek = DateTime.fromISO(week).minus({ weeks: 1 }).toISODate()!;
  const config = await readLeagueConfig();
  const ladder = config.tiers;
  const prev = await latest(u.id);
  let tier = prev ? snapTier(num(prev.tier), ladder) : ladder[0];
  let last: LastWeek | null = null;
  if (prev && prev.week === lastWeek) {
    const settled = settleWeek({ tier: num(prev.tier), xp: num(prev.xp), week: lastWeek }, (await groupOf(pass, lastWeek, num(prev.tier), num(prev.grp))).map((r) => ({ userId: r.userId, xp: num(r.xp) })), u.id, ladder);
    tier = settled.tier;
    last = settled.last;
    // Weekly prizes, paid once per student per week (only when the owner has them on).
    if (config.prizes && last.prize) await payPrize(u.id, lastWeek, last.tier, last.rank, last.prize).catch(() => {});
    if (!config.prizes) last.prize = null;
  }
  const grp = chooseGroup(await sizesFor(pass, week), tier, groupSizeFor(week));
  // updatedAt starts at the epoch so their own XP is computed the first time they look.
  await prisma.$executeRawUnsafe(
    `INSERT INTO "RewardBoard" ("userId","week","name","tier","grp","xp","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)},0,${ph(6)}) ON CONFLICT ("userId","week") DO NOTHING`,
    u.id,
    week,
    displayName(u.name),
    tier,
    grp,
    new Date(0).toISOString()
  );
  return { tier, last };
}

/* Prizes paid, one row per student per week, so a rollover that runs twice
   (two servers, a retry) can never pay twice. Created the first time a prize
   is paid. */
async function prizeTable() {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "LeaguePrize" ("userId" TEXT NOT NULL, "week" TEXT NOT NULL, "tier" INTEGER NOT NULL, "rank" INTEGER NOT NULL, "prize" TEXT NOT NULL, "paidAt" TEXT NOT NULL, PRIMARY KEY ("userId", "week"))`);
}
async function payPrize(userId: string, week: string, tier: number, rank: number, prize: Prize) {
  await prizeTable();
  const inserted = await prisma.$executeRawUnsafe(
    `INSERT INTO "LeaguePrize" ("userId","week","tier","rank","prize","paidAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)},${ph(6)}) ON CONFLICT ("userId","week") DO NOTHING`,
    userId, week, tier, rank, JSON.stringify(prize), new Date().toISOString()
  );
  if (!inserted) return; // already paid
  if (prize.gems) await grantGems(userId, prize.gems);
  for (const item of prize.items) await grantItem(userId, item);
  if (prize.freezes) await grantFreezes(userId, prize.freezes);
}
async function paidPrize(userId: string, week: string): Promise<Prize | null> {
  try {
    const r = await prisma.$queryRawUnsafe<{ prize: string }[]>(`SELECT "prize" FROM "LeaguePrize" WHERE "userId" = ${ph(1)} AND "week" = ${ph(2)}`, userId, week);
    return r[0] ? (JSON.parse(r[0].prize) as Prize) : null;
  } catch {
    return null;
  }
}

export interface Standing {
  /** So a row can open their profile. */
  userId: string;
  name: string;
  xp: number;
  rank: number;
  /** Where they'd finish if the week ended now: moving up, down, or staying. */
  zone?: LeagueZone;
  you: boolean;
  /** What they wear: shown on the board so the shop is worth something. */
  look?: { icon: string | null; frame: string | null; title: string | null; guide: boolean; tier?: GuideTier | null; banner?: string | null; namestyle?: string | null; avatar?: AvatarConfig | null };
}

/** Equipped icon, frame and title (plus Guide status) for a group. One query
 * each, never the whole state. */
async function looksFor(ids: string[]): Promise<Map<string, NonNullable<Standing["look"]>>> {
  const out = new Map<string, NonNullable<Standing["look"]>>();
  if (!ids.length) return out;
  const marks = ids.map((_, i) => ph(i + 1)).join(",");
  const [states, users] = await Promise.all([
    prisma.$queryRawUnsafe<{ userId: string; equipped: string }[]>(`SELECT "userId", "equipped" FROM "RewardState" WHERE "userId" IN (${marks})`, ...ids).catch(() => []),
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, workspaceEmoji: true } }),
  ]);
  const tiers = new Map(users.map((u) => [u.id, guideTierFromJson(u.workspaceEmoji)] as const).filter((x): x is readonly [string, GuideTier] => !!x[1]));
  const guide = new Set(tiers.keys());
  for (const s of states) {
    let eq: { icon?: string | null; frame?: string | null; title?: string | null; banner?: string | null; namestyle?: string | null; prefs?: { enabled?: boolean; avatar?: Partial<AvatarConfig>; avatarPic?: boolean } } = {};
    try {
      eq = JSON.parse(s.equipped);
    } catch {}
    if (eq.prefs?.enabled === false) continue;
    out.set(s.userId, { icon: eq.icon ?? null, frame: eq.frame ?? null, title: eq.title ? (itemById(eq.title)?.name ?? null) : null, guide: guide.has(s.userId), tier: tiers.get(s.userId) ?? null, banner: eq.banner ?? null, namestyle: eq.namestyle ?? null, avatar: shownAvatar(eq.prefs) });
  }
  for (const id of guide) if (!out.has(id)) out.set(id, { icon: null, frame: null, title: null, guide: true, tier: tiers.get(id) ?? null });
  return out;
}
export interface LeagueView {
  joined: boolean;
  week: string;
  endsAt: string;
  tier: number;
  tierName: string;
  size: number;
  rank: number;
  xp: number;
  up: number;
  down: number;
  standings: Standing[];
  /** How last week ended, if they were in it. */
  last: LastWeek | null;
  /** This week's prizes for 1st, 2nd and 3rd in their league (empty when prizes are off). */
  prizes: Prize[];
  /** The leagues in use, lowest first (Diamond is always last). */
  ladder: { id: number; name: string }[];
}

function weekOf(tz: string, now = new Date()) {
  return DateTime.fromJSDate(now).setZone(tz).startOf("week");
}

export async function leagueView(userId: string, name: string | null, tz: string, opts: { sync?: boolean } = {}): Promise<LeagueView> {
  await ensure();
  const monday = weekOf(tz);
  const week = monday.toISODate()!;
  const lastWeek = monday.minus({ weeks: 1 }).toISODate()!;
  const endsAt = monday.plus({ weeks: 1 }).toUTC().toISO()!;
  const config = await readLeagueConfig();
  const ladder = config.tiers;
  const ladderNames = ladder.map((id) => ({ id, name: LEAGUES[id].name }));
  const empty: LeagueView = { joined: false, week, endsAt, tier: ladder[0], tierName: LEAGUES[ladder[0]].name, size: 0, rank: 0, xp: 0, up: 0, down: 0, standings: [], last: null, prizes: [], ladder: ladderNames };
  let me = await mine(userId, week);
  const prev = await mine(userId, lastWeek);
  let last: LeagueView["last"] = null;

  if (!me && !prev) return empty; // never joined (or left)

  // Boards are filled in ahead of time, but if this student isn't on this
  // week's yet, do the weekly rollover now.
  if (!me) {
    last = (await placeInWeek(newPass(), { id: userId, name }, week)).last;
    me = await mine(userId, week);
  }
  if (!me) return empty;

  // How last week ended stays visible for the week.
  if (!last && prev) {
    const group = await rows(lastWeek, num(prev.tier), num(prev.grp));
    const at = group.findIndex((r) => r.userId === userId) + 1;
    // v2 weeks share ranks for ties.
    const rank = at > 0 && lastWeek >= LEAGUE_V2_WEEK ? group.filter((r) => num(r.xp) > num(prev.xp)).length + 1 : at;
    if (at > 0) last = { tier: num(prev.tier), rank, size: group.length, result: num(me.tier) > num(prev.tier) ? "promoted" : num(me.tier) < num(prev.tier) ? "demoted" : "stayed", xp: num(prev.xp) };
  }
  if (last && config.prizes) last.prize = (await paidPrize(userId, lastWeek)) ?? last.prize ?? null;

  // Refresh this student's own XP (computed on the server, from the same
  // engine, so it can't be forged), at most once a minute.
  const stale = Date.now() - new Date(me.updatedAt).getTime() > 60_000;
  if (opts.sync || stale) {
    const stored = await readState(userId);
    if (stored) {
      const p = await serverProgress(userId, tz, stored);
      const xp = leagueXpForWeek(p.events, week);
      await prisma.$executeRawUnsafe(`UPDATE "RewardBoard" SET "xp" = ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "week" = ${ph(4)}`, xp, new Date().toISOString(), userId, week);
      me = (await mine(userId, week))!;
    }
  }

  const group = await rows(week, num(me.tier), num(me.grp));
  const { up, down } = leagueMoves(group.length, num(me.tier), ladder, week);
  const looks = await looksFor(group.map((r) => r.userId)).catch(() => new Map<string, NonNullable<Standing["look"]>>());
  // v2 weeks: shared ranks for ties and server-decided zones; older weeks
  // keep their row order (first there wins), as they always did.
  const v2 = week >= LEAGUE_V2_WEEK;
  const zones = leagueZones(group.map((r) => ({ userId: r.userId, xp: num(r.xp) })), up, down);
  const standings: Standing[] = group.map((r, i) => {
    const z = zones.get(r.userId)!;
    const rank = v2 ? z.rank : i + 1;
    const zone: LeagueZone = v2 ? z.zone : up > 0 && rank <= up && num(r.xp) > 0 ? "up" : down > 0 && rank > group.length - down ? "down" : "stay";
    return { userId: r.userId, name: r.name, xp: num(r.xp), rank, zone, you: r.userId === userId, look: looks.get(r.userId) };
  });
  return {
    joined: true,
    week,
    endsAt,
    tier: num(me.tier),
    tierName: LEAGUES[num(me.tier)].name,
    size: group.length,
    rank: standings.find((s) => s.you)?.rank ?? group.length,
    xp: num(me.xp),
    up,
    down,
    standings,
    last,
    prizes: config.prizes ? ([1, 2, 3].map((r) => prizeFor(num(me!.tier), r, ladder)).filter(Boolean) as Prize[]) : [],
    ladder: ladderNames,
  };
}

/** Their place on a league board this week or last, if they're on one. */
export async function boardRow(userId: string): Promise<{ tier: number; xp: number } | null> {
  await ensure();
  const r = await latest(userId).catch(() => null);
  if (!r || r.week < DateTime.utc().minus({ days: 14 }).toISODate()!) return null;
  return { tier: num(r.tier), xp: num(r.xp) };
}

export interface LeaguePeek {
  tier: number;
  tierName: string;
  /** Students in this league this week, across every group. */
  size: number;
  /** The top ten this week. */
  standings: Standing[];
}

/** A look at another league: its top ten this week, across its groups. */
export async function leaguePeek(userId: string, tz: string, tier: number): Promise<LeaguePeek | null> {
  await ensure();
  if (!LEAGUES[tier]) return null;
  const week = weekOf(tz).toISODate()!;
  const [top, count] = await Promise.all([
    prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "tier" = ${ph(2)} ORDER BY "xp" DESC, "updatedAt" ASC LIMIT 10`, week, tier),
    prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "tier" = ${ph(2)}`, week, tier),
  ]);
  const looks = await looksFor(top.map((r) => r.userId)).catch(() => new Map<string, NonNullable<Standing["look"]>>());
  return { tier, tierName: LEAGUES[tier].name, size: num(count[0]?.n ?? 0), standings: top.map((r, i) => ({ userId: r.userId, name: r.name, xp: num(r.xp), rank: i + 1, you: r.userId === userId, look: looks.get(r.userId) })) };
}

export async function joinLeague(userId: string, name: string | null, tz: string) {
  await ensure();
  const week = weekOf(tz).toISODate()!;
  if (await mine(userId, week)) return;
  await placeInWeek(newPass(), { id: userId, name }, week);
}

export async function leaveLeague(userId: string) {
  await ensure();
  // Remove every row so nothing of theirs stays on anyone's board.
  await prisma.$executeRawUnsafe(`DELETE FROM "RewardBoard" WHERE "userId" = ${ph(1)}`, userId);
}

const ACTIVE_WINDOW_MS = 7 * 86_400_000;

/** Who belongs on a board: a main account with Canvas connected that was
 * active in the past week, and hasn't left leagues or turned Rewards off.
 * Extra workspaces are the same person as their main account, so they're
 * skipped. Nobody has to open Rewards (or anything) first. */
async function eligibleStudents(now: number) {
  const [users, out] = await Promise.all([
    prisma.user.findMany({
      where: {
        isActive: true,
        lastActiveAt: { gte: new Date(now - ACTIVE_WINDOW_MS) },
        canvasConnection: { isNot: null },
        NOT: { passwordHash: { startsWith: "workspace:" } },
      },
      select: { id: true, name: true, timezone: true },
    }),
    leagueOptOuts(),
  ]);
  return users.filter((u) => !out.has(u.id));
}

/* ------------------------------------------------------------ global board
   The week's top three across every league (rules in global-board.ts).
   Settled once per week: the SiteFlag `global-week:<week>` is claimed before
   anything is given, so a second run (another server, a retry) gives
   nothing. Winners get one in-app notice (the bell), never a push or email. */
export type GlobalWinner = { userId: string; name: string; xp: number; rank: number; title: string };
const globalKey = (week: string) => `global-week:${week}`;

async function readGlobalWeek(week: string): Promise<GlobalWinner[] | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: globalKey(week) } }).catch(() => null);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as GlobalWinner[];
  } catch {
    return [];
  }
}

async function giveGlobalPrize(p: GlobalPrize, week: string) {
  await grantItem(p.userId, p.title);
  let cosmetic: string | null = null;
  if (p.cosmetic) {
    const owned = (await readState(p.userId))?.unlocked ?? [];
    cosmetic = CHAMPION_COSMETICS.find((id) => !owned.includes(id)) ?? null;
    if (cosmetic) await grantItem(p.userId, cosmetic);
  }
  await recordGlobalWin(p.userId, week, p.rank);
  const title = itemById(p.title)?.name ?? "a new title";
  const piece = cosmetic ? itemById(cosmetic) : null;
  const extra = piece ? ` and the ${piece.name}${piece.kind === "frame" ? " frame" : ""}` : "";
  await prisma.adminNotification.create({
    data: { userId: p.userId, batchId: `global:${week}:${p.userId}`, title: `You were #${p.rank} on all of Docket last week`, body: `You got the ${title} title${extra}. Wear it from Style.` },
  });
}

/** Gives last week's global prizes, once. Returns the winners (from the
 * record if they were already given), or null while the week is still
 * running somewhere. Safe to call often. */
export async function settleGlobalWeek(week: string): Promise<GlobalWinner[] | null> {
  if (!weekIsOver(week)) return null;
  const done = await readGlobalWeek(week);
  if (done) return done;
  await ensure();
  const all = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "xp" > 0`, week);
  const prizes = globalPrizes(rankGlobal(all.map((r) => ({ userId: r.userId, name: r.name, xp: num(r.xp), updatedAt: r.updatedAt }))));
  const winners: GlobalWinner[] = prizes.map((p) => ({ userId: p.userId, name: p.name, xp: p.xp, rank: p.rank, title: itemById(p.title)?.name ?? "" }));
  // Claim the week first so two runs can't both give.
  try {
    await prisma.siteFlag.create({ data: { key: globalKey(week), value: JSON.stringify(winners) } });
  } catch {
    return (await readGlobalWeek(week)) ?? winners;
  }
  for (const p of prizes) await giveGlobalPrize(p, week).catch(() => {});
  return winners;
}

export interface GlobalView {
  week: string;
  /** This week's top three across every league (more on a tie). */
  top: Standing[];
  /** Your place on it this week (null with no XP yet). */
  you: { rank: number; xp: number } | null;
  /** Students on any board this week. */
  size: number;
  /** Last week's winners, once it's settled. */
  last: (Omit<GlobalWinner, "userId"> & { you: boolean })[] | null;
}

export async function globalView(userId: string, tz: string): Promise<GlobalView> {
  await ensure();
  const monday = weekOf(tz);
  const week = monday.toISODate()!;
  const lastWeek = monday.minus({ weeks: 1 }).toISODate()!;
  const [top, count, mineRow, last] = await Promise.all([
    prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "xp" > 0 ORDER BY "xp" DESC, "updatedAt" ASC LIMIT 12`, week),
    prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "RewardBoard" WHERE "week" = ${ph(1)}`, week),
    mine(userId, week),
    settleGlobalWeek(lastWeek).catch(() => null),
  ]);
  const ranked = topThree(rankGlobal(top.map((r) => ({ userId: r.userId, name: r.name, xp: num(r.xp), updatedAt: r.updatedAt }))));
  const looks = await looksFor(ranked.map((r) => r.userId)).catch(() => new Map<string, NonNullable<Standing["look"]>>());
  let you: GlobalView["you"] = null;
  if (mineRow && num(mineRow.xp) > 0) {
    const ahead = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "xp" > ${ph(2)}`, week, num(mineRow.xp));
    you = { rank: num(ahead[0]?.n ?? 0) + 1, xp: num(mineRow.xp) };
  }
  return {
    week,
    top: ranked.map((r) => ({ userId: r.userId, name: r.name, xp: r.xp, rank: r.rank, you: r.userId === userId, look: looks.get(r.userId) })),
    you,
    size: num(count[0]?.n ?? 0),
    last: last ? last.map(({ userId: id, ...w }) => ({ ...w, you: id === userId })) : null,
  };
}

let lastRun = 0;

/** Puts every eligible student on this week's board (rolling last week over
 * for anyone who was in a league) and keeps names current. Cheap when nothing
 * has changed, so it runs when the league page loads and from cron. Without
 * `force` it runs at most once every five minutes per server instance. Returns
 * how many students it added. */
export async function syncLeagueMembers(opts: { force?: boolean } = {}): Promise<number> {
  const now = Date.now();
  if (!opts.force && now - lastRun < 5 * 60_000) return 0;
  lastRun = now;
  await ensure();
  // The weekly rollover also settles last week's global top three (once).
  await settleGlobalWeek(DateTime.utc().startOf("week").minus({ weeks: 1 }).toISODate()!).catch(() => null);
  const students = await eligibleStudents(now);
  if (!students.length) return 0;

  // Their own timezone decides when the week starts.
  const weekOfStudent = new Map(students.map((s) => [s.id, weekOf(s.timezone).toISODate()!]));
  const boards = new Map<string, Map<string, string>>(); // week -> userId -> name on the board
  for (const w of new Set(weekOfStudent.values())) {
    const r = await prisma.$queryRawUnsafe<{ userId: string; name: string }[]>(`SELECT "userId", "name" FROM "RewardBoard" WHERE "week" = ${ph(1)}`, w);
    boards.set(w, new Map(r.map((x) => [x.userId, x.name])));
  }

  // League v2: place the most active first, so each tier's groups of 20 fill
  // with students of similar activity (last week's league XP, then nothing).
  const lastXp = new Map<string, number>();
  for (const w of new Set(weekOfStudent.values())) {
    const lw = DateTime.fromISO(w).minus({ weeks: 1 }).toISODate()!;
    const r = await prisma.$queryRawUnsafe<{ userId: string; xp: number | bigint }[]>(`SELECT "userId", "xp" FROM "RewardBoard" WHERE "week" = ${ph(1)}`, lw);
    for (const x of r) lastXp.set(x.userId, num(x.xp));
  }
  const ordered = sortForGrouping(students, lastXp);

  const pass = newPass();
  let added = 0;
  for (const s of ordered) {
    const week = weekOfStudent.get(s.id)!;
    const onBoard = boards.get(week)!.get(s.id);
    if (onBoard === undefined) {
      await placeInWeek(pass, s, week);
      added++;
    } else if (onBoard !== displayName(s.name)) {
      await prisma.$executeRawUnsafe(`UPDATE "RewardBoard" SET "name" = ${ph(1)} WHERE "userId" = ${ph(2)} AND "week" = ${ph(3)}`, displayName(s.name), s.id, week);
    }
  }
  return added;
}

/** The student's group on their most recent board (for Guide kudos and
 * shouts). Members are first name and last initial only. */
export async function groupFor(userId: string): Promise<{ week: string; tier: number; grp: number; members: { userId: string; name: string }[] } | null> {
  await ensure();
  const me = await latest(userId);
  if (!me) return null;
  const group = await rows(me.week, num(me.tier), num(me.grp));
  return { week: me.week, tier: num(me.tier), grp: num(me.grp), members: group.map((r) => ({ userId: r.userId, name: r.name })) };
}

/** Admin: move a student up or down a league for the current week. */
export async function moveTier(userId: string, delta: 1 | -1): Promise<{ from: number; to: number } | null> {
  await ensure();
  const me = await latest(userId);
  if (!me) return null;
  const from = num(me.tier);
  const ladder = (await readLeagueConfig()).tiers;
  const to = delta > 0 ? stepUp(from, ladder) : stepDown(from, ladder);
  if (to === from) return { from, to };
  const pass = newPass();
  const grp = chooseGroup(await sizesFor(pass, me.week), to);
  await prisma.$executeRawUnsafe(
    `UPDATE "RewardBoard" SET "tier" = ${ph(1)}, "grp" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "week" = ${ph(4)}`,
    to,
    grp,
    userId,
    me.week
  );
  return { from, to };
}

/** Every board of the latest week, for the admin's league view: full names
 * (from User), tiers and groups in order, XP high to low. */
export async function adminBoards(): Promise<{ config: Awaited<ReturnType<typeof readLeagueConfig>>; week: string | null; boards: { tier: number; tierName: string; grp: number; up: number; down: number; members: { userId: string; name: string; xp: number; updatedAt: string }[] }[] }> {
  await ensure();
  const config = await readLeagueConfig();
  const latestWeek = await prisma.$queryRawUnsafe<{ week: string | null }[]>(`SELECT MAX("week") AS "week" FROM "RewardBoard"`);
  const week = latestWeek[0]?.week ?? null;
  if (!week) return { config, week: null, boards: [] };
  const all = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)} ORDER BY "tier" DESC, "grp" ASC, "xp" DESC, "updatedAt" ASC`, week);
  const users = await prisma.user.findMany({ where: { id: { in: all.map((r) => r.userId) } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  const boards = new Map<string, { tier: number; tierName: string; grp: number; up: number; down: number; members: { userId: string; name: string; xp: number; updatedAt: string }[] }>();
  for (const r of all) {
    const tier = num(r.tier), grp = num(r.grp);
    const k = `${tier}:${grp}`;
    if (!boards.has(k)) boards.set(k, { tier, tierName: LEAGUES[tier]?.name ?? `Tier ${tier}`, grp, up: 0, down: 0, members: [] });
    boards.get(k)!.members.push({ userId: r.userId, name: names.get(r.userId) ?? r.name, xp: num(r.xp), updatedAt: r.updatedAt });
  }
  for (const b of boards.values()) Object.assign(b, leagueMoves(b.members.length, b.tier, config.tiers, week ?? undefined));
  return { config, week, boards: [...boards.values()] };
}

/** After the owner changes which leagues are in use: anyone on this week's
 * board in a league that's now off moves to the nearest one in use below it
 * (or the lowest), into a group with room. Returns how many moved. */
export async function applyLadderNow(ladder: number[]): Promise<number> {
  await ensure();
  const latestWeek = await prisma.$queryRawUnsafe<{ week: string | null }[]>(`SELECT MAX("week") AS "week" FROM "RewardBoard"`);
  const week = latestWeek[0]?.week;
  if (!week) return 0;
  const all = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "week" = ${ph(1)}`, week);
  const pass = newPass();
  let moved = 0;
  for (const r of all) {
    const tier = num(r.tier);
    if (ladder.includes(tier)) continue;
    const to = snapTier(tier, ladder);
    const grp = chooseGroup(await sizesFor(pass, week), to);
    await prisma.$executeRawUnsafe(`UPDATE "RewardBoard" SET "tier" = ${ph(1)}, "grp" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "week" = ${ph(4)}`, to, grp, r.userId, week);
    moved++;
  }
  return moved;
}
