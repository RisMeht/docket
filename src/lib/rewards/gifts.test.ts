import { describe, expect, it } from "vitest";
import { GIFTS_FROM, giftGems, giftPieces, giftsWaiting, startLevel } from "./gifts";
import { levelStart, type XpEvent } from "./engine";

const ev = (day: string, xp: number): XpEvent => ({ at: `${day}T12:00:00.000Z`, day, label: "x", xp, kind: "assignment" });

describe("level gifts", () => {
  it("pays the level you had when Rewards 3 began and every level after, once each", () => {
    const before = ev("2026-11-20", levelStart(5));
    expect(startLevel([before])).toBe(5);
    // Badge XP is always dated today, so it never moves the line.
    expect(startLevel([before, { ...ev("2026-11-20", 9999), kind: "badge" }])).toBe(5);
    expect(giftsWaiting([before], 5, [])).toEqual([5]);
    expect(giftsWaiting([before, ev(GIFTS_FROM, 1)], 7, [5])).toEqual([6, 7]);
    expect(giftsWaiting([before], 7, [5, 6, 7])).toEqual([]);
  });
  it("offers a stable piece you don't own, or gems that grow with the level", () => {
    const a = giftPieces("user-a", 6, []);
    expect(a.length).toBe(3);
    expect(giftPieces("user-a", 6, [])).toEqual(a);
    expect(giftPieces("user-a", 6, [a[0].id])[0].id).not.toBe(a[0].id);
    for (const i of a) expect([300, 800]).toContain(i.price);
    expect(giftGems(10)).toBeGreaterThan(giftGems(2));
    expect(giftGems(100)).toBe(400);
  });
});
