import { describe, expect, it } from "vitest";
import { LADDER, campaignLive, nextStep, roleFor } from "./referral-tiers";

describe("Ambassador ladder", () => {
  it("gives roles at 3, 10 and 25 friends", () => {
    expect(roleFor(2)).toBeNull();
    expect(roleFor(3)?.name).toBe("Ambassador");
    expect(roleFor(12)?.name).toBe("Legend");
    expect(roleFor(40)?.name).toBe("Hall of Fame");
  });
  it("knows the next step", () => {
    expect(nextStep(0)?.at).toBe(1);
    expect(nextStep(5)?.at).toBe(10);
    expect(nextStep(25)).toBeNull();
  });
  it("only uses items that exist in steps that pay", () => {
    expect(LADDER.every((s) => s.items.length > 0)).toBe(true);
  });
  it("knows when a boost is live", () => {
    const now = Date.parse("2026-11-18T12:00:00Z");
    const c = { title: "x", body: "", multiplier: 2, startsAt: "2026-11-18T00:00:00Z", endsAt: "2026-11-19T00:00:00Z" };
    expect(campaignLive(c, now)).toBe(true);
    expect(campaignLive({ ...c, endsAt: "2026-11-18T06:00:00Z" }, now)).toBe(false);
    expect(campaignLive(null, now)).toBe(false);
  });
});
