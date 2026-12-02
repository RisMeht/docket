import { describe, expect, it } from "vitest";
import { GEM_GIFT, giftProblem, giftRoom, ledgerFor, nudgeById } from "@/lib/friends-rules";

const base = { level: 5, since: "2026-11-20", today: "2026-12-02", pairSent: 0, mySent: 0, balance: 500 };

describe("gem gifts", () => {
  it("lets settled friends send up to the per-friend cap", () => {
    expect(giftRoom(base)).toEqual({ left: GEM_GIFT.perFriend, why: null });
    expect(giftRoom({ ...base, pairSent: 25 }).left).toBe(25);
  });
  it("blocks new accounts and new friendships", () => {
    expect(giftRoom({ ...base, level: 2 }).left).toBe(0);
    expect(giftRoom({ ...base, since: "2026-12-01" }).why).toMatch(/days as friends/);
    expect(giftRoom({ ...base, since: undefined }).left).toBe(0);
  });
  it("caps the week across all friends and the balance", () => {
    expect(giftRoom({ ...base, mySent: 90 }).left).toBe(10);
    expect(giftRoom({ ...base, mySent: 100 }).left).toBe(0);
    expect(giftRoom({ ...base, balance: 30 }).left).toBe(30);
    expect(giftRoom({ ...base, balance: 5 }).left).toBe(0);
  });
  it("checks amount, room and what they can still receive", () => {
    const room = giftRoom(base);
    expect(giftProblem(25, room, 0)).toBeNull();
    expect(giftProblem(30, room, 0)).toMatch(/10, 25 or 50/);
    expect(giftProblem(50, { left: 25, why: null }, 0)).toMatch(/up to 25/);
    expect(giftProblem(50, room, GEM_GIFT.receive - 25)).toMatch(/Monday/);
  });
  it("resets the ledger each week", () => {
    expect(ledgerFor({ week: "2026-11-23", sent: 100, got: 40 }, "2026-11-30")).toEqual({ week: "2026-11-30", sent: 0, got: 0 });
    expect(ledgerFor({ week: "2026-11-30", sent: 20, got: 0 }, "2026-11-30").sent).toBe(20);
  });
  it("only knows preset nudges", () => {
    expect(nudgeById("proud").label).toBe("Nice work");
    expect(nudgeById("anything").id).toBe("cheer");
  });
});
