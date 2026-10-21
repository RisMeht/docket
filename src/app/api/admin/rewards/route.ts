import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { grantGems, readState, serverProgress, type StoredState } from "@/lib/rewards/server";
import { z } from "zod";
import { audit } from "@/lib/admin-tables";
import { itemById } from "@/lib/rewards/catalog";
import { LEAGUES } from "@/lib/rewards/engine";

export const maxDuration = 60;

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const num = (v: unknown) => Number(v ?? 0);

type Person = { id: string; name: string; level: number; xp: number; streak: number; badges: number };
let cache: { at: number; body: unknown } | null = null;

/** Everyone who has started Rewards (the table may not exist yet). */
async function startedStates(): Promise<{ userId: string; state: StoredState }[]> {
  let ids: { userId: string }[] = [];
  try {
    ids = await prisma.$queryRawUnsafe<{ userId: string }[]>(`SELECT "userId" FROM "RewardState"`);
  } catch {
    return [];
  }
  const out: { userId: string; state: StoredState }[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.all(ids.slice(i, i + 10).map(async ({ userId }) => ({ userId, state: await readState(userId) })));
    for (const b of batch) if (b.state) out.push({ userId: b.userId, state: b.state });
  }
  return out;
}

/** How Rewards is going: who's on, streaks, levels, badges, the shop and
 * this week's leagues. Streaks and levels are computed for the most
 * recently active students (up to 60), so it's cached for a few minutes. */
export async function GET() {
  try {
    await requireAdmin();
    if (cache && Date.now() - cache.at < 5 * 60_000) return NextResponse.json(cache.body);

    const [states, totalUsers] = await Promise.all([startedStates(), prisma.user.count({ where: { isActive: true } })]);
    const users = await prisma.user.findMany({ where: { id: { in: states.map((s) => s.userId) } }, select: { id: true, name: true, timezone: true, isActive: true, lastActiveAt: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    const live = states.filter((s) => byId.get(s.userId)?.isActive);

    const on = live.filter((s) => s.state.prefs.enabled);
    const adoption = {
      totalUsers,
      started: live.length,
      on: on.length,
      off: live.length - on.length,
      leagueOut: live.filter((s) => s.state.prefs.leagueOut).length,
      calm: live.filter((s) => s.state.prefs.calm).length,
      compact: live.filter((s) => s.state.prefs.widget === "compact").length,
      spentXp: live.reduce((n, s) => n + s.state.spent, 0),
    };

    // Shop: what people actually unlock.
    const shopCount = new Map<string, number>();
    for (const s of live) for (const id of s.state.unlocked) shopCount.set(id, (shopCount.get(id) ?? 0) + 1);
    const shop = [...shopCount.entries()]
      .map(([id, n]) => ({ id, name: itemById(id)?.name ?? id, kind: itemById(id)?.kind ?? "item", n }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 12);

    // Progress for the most recently active, a few at a time.
    const sample = on
      .filter((s) => byId.has(s.userId))
      .sort((a, b) => (byId.get(b.userId)!.lastActiveAt?.getTime() ?? 0) - (byId.get(a.userId)!.lastActiveAt?.getTime() ?? 0))
      .slice(0, 60);
    const people: Person[] = [];
    const badgeCount = new Map<string, { name: string; n: number }>();
    let questsDone = 0;
    for (let i = 0; i < sample.length; i += 6) {
      await Promise.all(
        sample.slice(i, i + 6).map(async (s) => {
          const u = byId.get(s.userId)!;
          try {
            const p = await serverProgress(s.userId, u.timezone, s.state);
            people.push({ id: u.id, name: u.name, level: p.level, xp: p.earned, streak: p.streak, badges: p.badges.filter((b) => b.earned).length });
            for (const b of p.badges) if (b.earned) badgeCount.set(b.id, { name: b.name, n: (badgeCount.get(b.id)?.n ?? 0) + 1 });
            questsDone += p.quests.filter((q) => q.done).length;
          } catch {}
        })
      );
    }
    const levels: number[] = [];
    for (const p of people) levels[p.level - 1] = (levels[p.level - 1] ?? 0) + 1;
    const dist = Array.from({ length: Math.max(1, levels.length) }, (_, i) => levels[i] ?? 0);

    // Leagues, latest week.
    let league: { week: string | null; players: number; tiers: { name: string; n: number; top: number }[]; top: { userId: string; name: string; tier: string; xp: number }[] } = { week: null, players: 0, tiers: [], top: [] };
    try {
      const wk = await prisma.$queryRawUnsafe<{ week: string }[]>(`SELECT MAX("week") AS week FROM "RewardBoard"`);
      const week = wk[0]?.week ?? null;
      if (week) {
        const ph = sqlite() ? "?" : "$1";
        const tiers = await prisma.$queryRawUnsafe<{ tier: number | bigint; n: number | bigint; top: number | bigint }[]>(`SELECT "tier", COUNT(*) AS n, MAX("xp") AS top FROM "RewardBoard" WHERE "week" = ${ph} GROUP BY "tier" ORDER BY "tier"`, week);
        const top = await prisma.$queryRawUnsafe<{ userId: string; name: string; tier: number | bigint; xp: number | bigint }[]>(`SELECT "userId","name","tier","xp" FROM "RewardBoard" WHERE "week" = ${ph} ORDER BY "xp" DESC LIMIT 10`, week);
        league = {
          week,
          players: tiers.reduce((n, t) => n + num(t.n), 0),
          tiers: tiers.map((t) => ({ name: LEAGUES[num(t.tier)]?.name ?? `Tier ${num(t.tier)}`, n: num(t.n), top: num(t.top) })),
          top: top.map((t) => ({ userId: t.userId, name: t.name, tier: LEAGUES[num(t.tier)]?.name ?? "", xp: num(t.xp) })),
        };
      }
    } catch {}

    const body = {
      adoption,
      sampled: people.length,
      avgLevel: people.length ? people.reduce((n, p) => n + p.level, 0) / people.length : 0,
      avgStreak: people.length ? people.reduce((n, p) => n + p.streak, 0) / people.length : 0,
      activeStreaks: people.filter((p) => p.streak > 0).length,
      totalXp: people.reduce((n, p) => n + p.xp, 0),
      questsDone,
      levels: dist,
      topStreaks: [...people].sort((a, b) => b.streak - a.streak).slice(0, 10),
      topXp: [...people].sort((a, b) => b.xp - a.xp).slice(0, 10),
      badges: [...badgeCount.entries()].map(([id, b]) => ({ id, ...b })).sort((a, b) => b.n - a.n).slice(0, 12),
      shop,
      league,
    };
    cache = { at: Date.now(), body };
    return NextResponse.json(body);
  } catch (err) {
    return handleApiError(err);
  }
}

const giftSchema = z.object({ gems: z.number().int().min(1).max(1000), note: z.string().trim().max(140).optional() });

/** Gift gems to every active student who has Rewards on (an event, a
 * holiday, an apology). Capped at 1000 each, and audited. */
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const { gems, note } = giftSchema.parse(await request.json());
    const states = (await startedStates()).filter((s) => s.state.prefs.enabled);
    const users = await prisma.user.findMany({ where: { id: { in: states.map((s) => s.userId) }, isActive: true }, select: { id: true } });
    const title = `${gems} gems from Docket`;
    const body = note || "A gift for everyone. Spend them in the Rewards shop.";
    for (let i = 0; i < users.length; i += 10) {
      await Promise.all(users.slice(i, i + 10).map((u) => grantGems(u.id, gems)));
    }
    await prisma.adminNotification.createMany({ data: users.map((u) => ({ userId: u.id, batchId: `gift-all:${Date.now()}`, title, body })) });
    await audit("gems_all", null, `${gems} to ${users.length}${note ? `: ${note}` : ""}`);
    cache = null;
    return NextResponse.json({ ok: true, students: users.length });
  } catch (err) {
    return handleApiError(err);
  }
}
