import { describe, expect, it } from "vitest";
import { GEM_GIFT, giftProblem, giftRoom, ledgerFor, nudgeById, overDailyCap } from "@/lib/friends-rules";

const base = { level: 5, since: "2026-11-20", today: "2026-12-02", sentToday: 0, balance: 500 };

describe("gem gifts", () => {
  it("lets settled friends send up to the daily cap", () => {
    expect(GEM_GIFT.perDay).toBe(50);
    expect(giftRoom(base)).toEqual({ left: 50, why: null, today: 50 });
    expect(giftRoom({ ...base, sentToday: 35 })).toEqual({ left: 15, why: null, today: 15 });
  });
  it("is calm and says when more comes once the day's cap is used", () => {
    const room = giftRoom({ ...base, sentToday: 50 });
    expect(room.left).toBe(0);
    expect(room.today).toBe(0);
    expect(room.why).toBe("You've sent today's 50 gems. You can send more tomorrow");
    // Over the cap (an old log) still reads as zero, never negative.
    expect(giftRoom({ ...base, sentToday: 70 }).today).toBe(0);
  });
  it("blocks new accounts and new friendships", () => {
    expect(giftRoom({ ...base, level: 2 }).left).toBe(0);
    expect(giftRoom({ ...base, since: "2026-12-01" }).why).toMatch(/days as friends/);
    expect(giftRoom({ ...base, since: undefined }).left).toBe(0);
  });
  it("never lets the balance go below zero", () => {
    expect(giftRoom({ ...base, balance: 30 }).left).toBe(30);
    expect(giftRoom({ ...base, balance: 30 }).today).toBe(50);
    expect(giftRoom({ ...base, balance: 0 }).left).toBe(0);
    expect(giftRoom({ ...base, balance: 0 }).why).toMatch(/Earn a few more/);
    expect(giftProblem(31, giftRoom({ ...base, balance: 30 }), 0)).toMatch(/up to 30/);
  });
  it("takes any whole amount from 1, and nothing else", () => {
    const room = giftRoom(base);
    expect(giftProblem(1, room, 0)).toBeNull();
    expect(giftProblem(37, room, 0)).toBeNull();
    expect(giftProblem(50, room, 0)).toBeNull();
    expect(giftProblem(0, room, 0)).toMatch(/at least 1/);
    expect(giftProblem(-5, room, 0)).toMatch(/at least 1/);
    expect(giftProblem(2.5, room, 0)).toMatch(/at least 1/);
    expect(giftProblem(51, room, 0)).toMatch(/up to 50 more today/);
    expect(giftProblem(20, giftRoom({ ...base, sentToday: 40 }), 0)).toMatch(/up to 10 more today/);
  });
  it("still caps what one person can receive in a week", () => {
    expect(giftProblem(25, giftRoom(base), GEM_GIFT.receive - 10)).toMatch(/Monday/);
  });
  it("takes back the later of two sends that went over together", () => {
    // 30 already sent, two sends of 20 at once: the first fits, the second doesn't.
    expect(overDailyCap(50, 20)).toBeNull();
    expect(overDailyCap(70, 20)).toBe("You've sent today's 50 gems. You can send more tomorrow");
    // 30 sent, then 15 and 20 at once: whoever counts 65 learns there's room for 5.
    expect(overDailyCap(65, 20)).toBe("You can send up to 5 more today");
  });
  it("resets the weekly receive ledger each week", () => {
    expect(ledgerFor({ week: "2026-11-23", sent: 100, got: 40 }, "2026-11-30")).toEqual({ week: "2026-11-30", sent: 0, got: 0 });
    expect(ledgerFor({ week: "2026-11-30", sent: 20, got: 0 }, "2026-11-30").sent).toBe(20);
  });
  it("only knows preset nudges", () => {
    expect(nudgeById("proud").label).toBe("Nice work");
    expect(nudgeById("anything").id).toBe("cheer");
  });
});
