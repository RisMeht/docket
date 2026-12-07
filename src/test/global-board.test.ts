import { describe, expect, it } from "vitest";
import { GLOBAL_TITLES, globalPrizes, rankGlobal, topThree, weekIsOver, winsLine, type BoardRow } from "@/lib/rewards/global-board";
import { itemById } from "@/lib/rewards/catalog";

const row = (userId: string, xp: number, updatedAt: string): BoardRow => ({ userId, name: userId, xp, updatedAt });

describe("global weekly board", () => {
  it("ranks by XP across every league and leaves out no-XP students", () => {
    const r = rankGlobal([row("a", 120, "2026-12-01T10:00:00Z"), row("b", 300, "2026-12-02T10:00:00Z"), row("c", 0, "2026-12-01T09:00:00Z"), row("d", 200, "2026-12-03T10:00:00Z")]);
    expect(r.map((x) => [x.userId, x.rank])).toEqual([["b", 1], ["d", 2], ["a", 3]]);
  });

  it("ties share the rank, earlier last XP time listed first", () => {
    const r = rankGlobal([row("late", 200, "2026-12-05T10:00:00Z"), row("early", 200, "2026-12-03T10:00:00Z"), row("x", 150, "2026-12-01T10:00:00Z"), row("y", 90, "2026-12-01T10:00:00Z")]);
    expect(r.map((x) => [x.userId, x.rank])).toEqual([["early", 1], ["late", 1], ["x", 3], ["y", 4]]);
    // More than three can share the top three on a tie.
    const tied = rankGlobal([row("a", 50, "1"), row("b", 40, "2"), row("c", 30, "3"), row("d", 30, "4")]);
    expect(topThree(tied).map((x) => x.userId)).toEqual(["a", "b", "c", "d"]);
  });

  it("only one Weekly Champion: the earlier of a tie for first wins the single prize", () => {
    const prizes = globalPrizes(rankGlobal([row("late", 200, "2026-12-05T10:00:00Z"), row("early", 200, "2026-12-03T10:00:00Z"), row("third", 100, "2026-12-01T10:00:00Z")]));
    const by = Object.fromEntries(prizes.map((p) => [p.userId, p]));
    expect(by.early).toMatchObject({ rank: 1, title: GLOBAL_TITLES[1], cosmetic: true });
    expect(by.late).toMatchObject({ rank: 1, title: GLOBAL_TITLES[2], cosmetic: false });
    expect(by.third).toMatchObject({ rank: 3, title: GLOBAL_TITLES[3], cosmetic: false });
    expect(prizes.filter((p) => p.cosmetic)).toHaveLength(1);
  });

  it("titles are shared by a tie below first", () => {
    const prizes = globalPrizes(rankGlobal([row("a", 300, "1"), row("b", 200, "2"), row("c", 200, "3")]));
    expect(prizes.map((p) => p.title)).toEqual([GLOBAL_TITLES[1], GLOBAL_TITLES[2], GLOBAL_TITLES[2]]);
  });

  it("gives nothing when no one has XP, and prizes are titles in the catalog", () => {
    expect(globalPrizes(rankGlobal([row("a", 0, "1")]))).toEqual([]);
    for (const id of Object.values(GLOBAL_TITLES)) expect(itemById(id)).toMatchObject({ kind: "title", price: 0, giftOnly: true });
    expect(itemById(GLOBAL_TITLES[1])?.name).toBe("Weekly Champion");
  });

  it("settles only once the week is over in every time zone", () => {
    // The week of Monday Nov 30 ends Monday Dec 7 at 12:00 UTC (midnight at UTC-12).
    expect(weekIsOver("2026-11-30", new Date("2026-12-07T11:59:00Z"))).toBe(false);
    expect(weekIsOver("2026-11-30", new Date("2026-12-07T12:00:00Z"))).toBe(true);
    expect(weekIsOver("not a week", new Date())).toBe(false);
  });

  it("writes one line for the profile", () => {
    expect(winsLine([])).toBeNull();
    expect(winsLine([{ week: "2026-11-30", rank: 1 }])).toBe("Weekly Champion, week of Nov 30");
    expect(winsLine([{ week: "2026-11-30", rank: 1 }, { week: "2026-11-23", rank: 3 }])).toBe("Weekly Champion, week of Nov 30 · 2 top three weeks");
    expect(winsLine([{ week: "2026-11-23", rank: 2 }])).toBe("#2 on all of Docket, week of Nov 23");
  });
});
