import { DateTime } from "luxon";

/*
 * The weekly global board: the top three by League XP across every league
 * (pure rules, safe in tests). It reads the same weekly boards as leagues
 * (RewardBoard, see league.ts) and uses their tie rule: the same XP shares a
 * rank, and for anything only one person can get, the earlier last XP update
 * wins (the board's "updatedAt", the order leagues already use).
 *
 * Prizes are cosmetics and titles only, never gems. First place gets the
 * Weekly Champion title and a gift-only cosmetic; second and third get
 * smaller titles. Paid once per week, after the week is over everywhere.
 */

export type BoardRow = { userId: string; name: string; xp: number; updatedAt: string };
export type Ranked = BoardRow & { rank: number };

export const GLOBAL_TITLES = { 1: "title-weekly-champion", 2: "title-weekly-second", 3: "title-weekly-third" } as const;
/** First place also gets the first of these they don't own yet (existing gift-only art). */
export const CHAMPION_COSMETICS = ["frame-crown", "flame-cosmic", "fx-supernova"] as const;

/** XP high to low, earlier update first on equal XP; equal XP shares a rank
 * (1, 1, 3). Students with no XP aren't ranked. */
export function rankGlobal(rows: BoardRow[]): Ranked[] {
  const sorted = rows.filter((r) => r.xp > 0).sort((a, b) => b.xp - a.xp || a.updatedAt.localeCompare(b.updatedAt) || a.userId.localeCompare(b.userId));
  let rank = 0;
  return sorted.map((r, i) => {
    if (i === 0 || r.xp !== sorted[i - 1].xp) rank = i + 1;
    return { ...r, rank };
  });
}

/** Everyone ranked in the top three (more than three when there are ties). */
export const topThree = (ranked: Ranked[]) => ranked.filter((r) => r.rank <= 3);

export type GlobalPrize = { userId: string; name: string; xp: number; rank: number; title: string; cosmetic: boolean };

/** Who wins what. Titles follow the shared rank, except first place's prize
 * (Weekly Champion and the cosmetic), which only one person can win: the
 * earliest of those tied for first. Others tied for first get the second
 * place title. */
export function globalPrizes(ranked: Ranked[]): GlobalPrize[] {
  const champ = ranked.find((r) => r.rank === 1);
  return topThree(ranked).map((r) => {
    const isChamp = r.userId === champ?.userId;
    const place = isChamp ? 1 : Math.max(2, r.rank) as 2 | 3;
    return { userId: r.userId, name: r.name, xp: r.xp, rank: r.rank, title: GLOBAL_TITLES[place], cosmetic: isChamp };
  });
}

/** One line for a profile: the latest top three finish, and how many in all. */
export function winsLine(wins: { week: string; rank: number }[] | null | undefined): string | null {
  if (!wins?.length) return null;
  const last = [...wins].sort((a, b) => a.week.localeCompare(b.week)).at(-1)!;
  const when = DateTime.fromISO(last.week).toFormat("LLL d");
  const what = last.rank === 1 ? `Weekly Champion, week of ${when}` : `#${last.rank} on all of Docket, week of ${when}`;
  return wins.length > 1 ? `${what} · ${wins.length} top three weeks` : what;
}

/** A week's board can be settled once that Monday has started everywhere
 * (the last time zone is UTC-12), so nobody's week is still running. */
export function weekIsOver(week: string, now = new Date()): boolean {
  const end = DateTime.fromISO(week, { zone: "UTC-12" }).plus({ weeks: 1 });
  return end.isValid && now.getTime() >= end.toMillis();
}
