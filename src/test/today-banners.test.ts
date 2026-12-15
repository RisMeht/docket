import { describe, expect, it } from "vitest";
import { arrive, best, leave } from "@/lib/today-banners";

const empty = { active: new Set<never>(), current: null, since: 0, expanded: false };

describe("Today shows one banner at a time", () => {
  it("ranks Connect Canvas > wellbeing > holiday > invite", () => {
    expect(best(["invite", "holiday", "wellbeing"])).toBe("wellbeing");
    expect(best(["invite", "connect"])).toBe("connect");
  });
  it("keeps the one already on screen when a higher one loads later (no jump)", () => {
    let s = arrive(empty, "invite", 0);
    s = arrive(s, "wellbeing", 2000);
    expect(s.current).toBe("invite");
    expect([...s.active].sort()).toEqual(["invite", "wellbeing"]);
  });
  it("promotes the next by rank when the shown one is dismissed", () => {
    let s = arrive(empty, "invite", 0);
    s = arrive(s, "push", 2000);
    s = arrive(s, "holiday", 2100);
    s = leave(s, "invite", 3000);
    expect(s.current).toBe("holiday");
  });
  it("starts collapsed again once Today is left", () => {
    let s = { ...arrive(empty, "invite", 0), expanded: true };
    s = leave(s, "invite", 10);
    expect(s).toMatchObject({ current: null, expanded: false });
  });
});

describe("the More row", () => {
  it("stays put away until the saved time", async () => {
    const { moreHidden } = await import("@/lib/today-banners");
    expect(moreHidden(String(5000), 4000)).toBe(true);
    expect(moreHidden(String(5000), 6000)).toBe(false);
    expect(moreHidden(null, 0)).toBe(false);
  });
});

describe("first-render claims", () => {
  it("go to the first banner in rank order; later ones wait", async () => {
    const { createBannerClaims } = await import("@/lib/today-banners");
    const c = createBannerClaims();
    expect(c.claim("holiday")).toBe(true);
    expect(c.claim("invite")).toBe(false);
    expect(c.claim("push")).toBe(false);
    expect(c.claim("holiday")).toBe(true);
    expect(c.waiting()).toEqual(["invite", "push"]);
  });
});
