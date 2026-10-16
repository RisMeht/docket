import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { LEAGUES, leagueMoves, leagueXpForWeek } from "@/lib/rewards/engine";
import { allStartedStates, readState, serverProgress } from "@/lib/rewards/server";

/* Weekly leagues, in the spirit of Duolingo's: groups of up to 30 in the
   same tier, ranked by League XP for the week; the top move up, the bottom
   move down, and it resets every Monday. It's opt-in, shows first name and
   last initial only, and League XP only counts confirmed work (see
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

export const GROUP_SIZE = 30;
type Row = { userId: string; week: string; name: string; tier: number | bigint; grp: number | bigint; xp: number | bigint; updatedAt: string };
const num = (v: number | bigint) => Number(v);

const displayName = (full: string | null) => {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Student";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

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

/** The group with room in this tier this week, or a new one. */
async function pickGroup(week: string, tier: number) {
  const g = await prisma.$queryRawUnsafe<{ grp: number | bigint; n: number | bigint }[]>(
    `SELECT "grp", COUNT(*) AS n FROM "RewardBoard" WHERE "week" = ${ph(1)} AND "tier" = ${ph(2)} GROUP BY "grp" ORDER BY "grp" ASC`,
    week,
    tier
  );
  const open = g.find((x) => num(x.n) < GROUP_SIZE);
  if (open) return num(open.grp);
  return g.length ? Math.max(...g.map((x) => num(x.grp))) + 1 : 0;
}

export interface Standing {
  name: string;
  xp: number;
  rank: number;
  you: boolean;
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
  /** What happened at last week's rollover, if they were in it. */
  last: { tier: number; rank: number; size: number; result: "promoted" | "stayed" | "demoted"; xp: number } | null;
}

function weekOf(tz: string, now = new Date()) {
  return DateTime.fromJSDate(now).setZone(tz).startOf("week");
}

export async function leagueView(userId: string, name: string | null, tz: string, opts: { sync?: boolean } = {}): Promise<LeagueView> {
  await ensure();
  const monday = weekOf(tz);
  const week = monday.toISODate()!;
  const endsAt = monday.plus({ weeks: 1 }).toUTC().toISO()!;
  const empty: LeagueView = { joined: false, week, endsAt, tier: 0, tierName: LEAGUES[0].name, size: 0, rank: 0, xp: 0, up: 0, down: 0, standings: [], last: null };
  let me = await mine(userId, week);
  const lastWeek = monday.minus({ weeks: 1 }).toISODate()!;
  const prev = me ? null : await mine(userId, lastWeek);
  let last: LeagueView["last"] = null;

  if (!me && !prev) return empty; // never joined (or left)

  // Weekly rollover: look at how last week's group ended, move tiers.
  if (!me && prev) {
    const group = await rows(lastWeek, num(prev.tier), num(prev.grp));
    const rank = group.findIndex((r) => r.userId === userId) + 1;
    const { up, down } = leagueMoves(group.length, num(prev.tier));
    const played = num(prev.xp) > 0;
    let tier = num(prev.tier);
    let result: "promoted" | "stayed" | "demoted" = "stayed";
    if (played && rank <= up) {
      tier = Math.min(LEAGUES.length - 1, tier + 1);
      result = tier > num(prev.tier) ? "promoted" : "stayed";
    } else if (down > 0 && rank > group.length - down) {
      tier = Math.max(0, tier - 1);
      result = tier < num(prev.tier) ? "demoted" : "stayed";
    }
    last = { tier: num(prev.tier), rank, size: group.length, result, xp: num(prev.xp) };
    const grp = await pickGroup(week, tier);
    await prisma.$executeRawUnsafe(
      `INSERT INTO "RewardBoard" ("userId","week","name","tier","grp","xp","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)},0,${ph(6)}) ON CONFLICT ("userId","week") DO NOTHING`,
      userId,
      week,
      displayName(name),
      tier,
      grp,
      new Date().toISOString()
    );
    me = await mine(userId, week);
  }
  if (!me) return empty;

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
  const { up, down } = leagueMoves(group.length, num(me.tier));
  const standings = group.map((r, i) => ({ name: r.name, xp: num(r.xp), rank: i + 1, you: r.userId === userId }));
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
  };
}

export async function joinLeague(userId: string, name: string | null, tz: string) {
  await ensure();
  const week = weekOf(tz).toISODate()!;
  if (await mine(userId, week)) return;
  // Keep a previous tier if they've played before.
  const hist = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardBoard" WHERE "userId" = ${ph(1)} ORDER BY "week" DESC LIMIT 1`, userId);
  const tier = hist[0] ? num(hist[0].tier) : 0;
  const grp = await pickGroup(week, tier);
  await prisma.$executeRawUnsafe(
    `INSERT INTO "RewardBoard" ("userId","week","name","tier","grp","xp","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)},0,${ph(6)})`,
    userId,
    week,
    displayName(name),
    tier,
    grp,
    new Date(0).toISOString()
  );
}

export async function leaveLeague(userId: string) {
  await ensure();
  // Remove every row so nothing of theirs stays on anyone's board.
  await prisma.$executeRawUnsafe(`DELETE FROM "RewardBoard" WHERE "userId" = ${ph(1)}`, userId);
}

/** Puts every student who has Rewards on, and hasn't opted out, into this
 * week's league (run daily, so nobody has to open the app first). */
export async function joinEveryone(): Promise<number> {
  const started = (await allStartedStates()).filter((s) => s.state.prefs.enabled && !s.state.prefs.leagueOut);
  if (!started.length) return 0;
  const users = await prisma.user.findMany({ where: { id: { in: started.map((s) => s.userId) }, isActive: true }, select: { id: true, name: true, timezone: true } });
  for (const u of users) await joinLeague(u.id, u.name, u.timezone);
  return users.length;
}
