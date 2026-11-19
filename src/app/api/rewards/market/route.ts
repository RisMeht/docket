import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { SHOP, collectionScore, currentDrop } from "@/lib/rewards/catalog";
import { readState, supplyLeft } from "@/lib/rewards/server";
import { guideTierFromJson, TIERS } from "@/lib/guide";
import { displayName } from "@/lib/rewards/league-rules";
import { isAdminEmail } from "@/lib/admin";

/*
 * The live side of the shop: the drop that's on (or next), how many of each
 * numbered piece are left, and the collector leaderboard. Supply and the
 * board are shared by everyone, so they're cached for a minute.
 */

let cache: { at: number; supply: Record<string, number>; board: { userId: string; name: string; score: number; items: number }[] } | null = null;

async function shared() {
  if (cache && Date.now() - cache.at < 60_000) return cache;
  const limited = SHOP.filter((i) => i.supply);
  const rows = await prisma.$queryRawUnsafe<{ userId: string; unlocked: string }[]>(`SELECT "userId", "unlocked" FROM "RewardState"`).catch(() => []);
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.userId) }, isActive: true }, select: { id: true, name: true, email: true, passwordHash: true } });
  const named = new Map(users.filter((u) => !u.passwordHash.startsWith("workspace:") && !isAdminEmail(u.email)).map((u) => [u.id, u.name]));
  const board = rows
    .filter((r) => named.has(r.userId))
    .map((r) => {
      let ids: string[] = [];
      try {
        ids = JSON.parse(r.unlocked) as string[];
      } catch {}
      return { userId: r.userId, name: displayName(named.get(r.userId) ?? null), score: collectionScore(ids), items: new Set(ids).size };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  cache = { at: Date.now(), supply: await supplyLeft(limited), board };
  return cache;
}

export async function GET() {
  try {
    const user = await requireUser();
    const tier = guideTierFromJson(user.workspaceEmoji);
    const early = tier ? TIERS[tier].early : 0;
    const [s, mine] = await Promise.all([shared(), readState(user.id)]);
    const myScore = collectionScore(mine?.unlocked ?? []);
    const rank = s.board.findIndex((x) => x.userId === user.id);
    const d = currentDrop(Date.now(), early);
    return NextResponse.json({
      drop: d ? { ...d.drop, open: d.open, early: d.early } : null,
      earlyHours: early,
      supply: s.supply,
      editions: mine?.prefs.editions ?? {},
      collectors: s.board.slice(0, 10).map((x) => ({ name: x.name, score: x.score, items: x.items, you: x.userId === user.id })),
      me: { score: myScore, rank: rank >= 0 ? rank + 1 : null, of: s.board.length },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
