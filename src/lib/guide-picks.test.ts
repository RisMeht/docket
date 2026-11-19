import { describe, expect, it } from "vitest";
import { guidePicks, type PickInput } from "./guide-picks";

const now = new Date("2026-11-18T12:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
const u = (over: Partial<PickInput>): PickInput => ({ id: "x", joined: ago(10), days: 0, recent: 0, minutes: 0, opens: 0, tier: null, ...over });

describe("guidePicks", () => {
  it("recommends new students with a strong start as Rising", () => {
    const r = guidePicks([u({ id: "new", joined: ago(10), days: 8, recent: 8 }), u({ id: "meh", joined: ago(10), days: 3, recent: 3 })], 0, now);
    expect(r.rising.map((p) => p.id)).toEqual(["new"]);
    expect(r.rising[0].reason).toContain("8 of the 10 days");
  });
  it("leaves older accounts out of Rising", () => {
    expect(guidePicks([u({ joined: ago(60), days: 50, recent: 10 })], 0, now).rising).toEqual([]);
  });
  it("recommends regulars and ready Rising Guides for Guide", () => {
    const r = guidePicks([u({ id: "reg", joined: ago(40), days: 25, recent: 9, invites: 1 }), u({ id: "ris", joined: ago(30), days: 22, recent: 10, tier: "rising", invites: 1 }), u({ id: "nofriend", joined: ago(40), days: 25, recent: 9 }), u({ id: "g", joined: ago(40), days: 30, recent: 9, tier: "guide" })], 0, now);
    expect(r.guide.map((p) => p.id).sort()).toEqual(["reg", "ris"]);
    expect(r.guide.find((p) => p.id === "ris")!.reason).toMatch(/ready to move up/);
  });
  it("counts Ambassadors as Rising and Guide picks", () => {
    const r = guidePicks([u({ id: "amb", joined: ago(12), days: 2, recent: 1, invites: 3 }), u({ id: "big", joined: ago(60), days: 4, recent: 0, invites: 5 })], 0, now);
    expect(r.rising.map((p) => p.id)).toEqual(["amb"]);
    expect(r.guide.map((p) => p.id)).toEqual(["big"]);
  });
  it("only recommends current Guides for OG, and counts open seats", () => {
    const r = guidePicks([u({ id: "g", joined: ago(90), days: 70, recent: 12, tier: "guide", invites: 3, chests: 9 }), u({ id: "g2", joined: ago(90), days: 70, recent: 12, tier: "guide", invites: 3, chests: 2 }), u({ id: "n", joined: ago(90), days: 70, recent: 12 })], 2, now);
    expect(r.og.map((p) => p.id)).toEqual(["g"]);
    expect(r.ogOpen).toBe(1);
    expect(guidePicks([], 5, now).ogOpen).toBe(0);
  });
});
