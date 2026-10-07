import { describe, expect, it } from "vitest";
import { pickAutoSync, LIGHT_EVERY_MS, FULL_EVERY_MS, IDLE_AFTER_MS } from "@/lib/auto-sync";

const now = 1_800_000_000_000;
const min = 60_000;

describe("pickAutoSync", () => {
  it("full sync when it never ran", () => expect(pickAutoSync({ now, lastInput: now, lightAt: 0, fullAt: 0 })).toBe("full"));
  it("nothing right after a full sync", () => expect(pickAutoSync({ now, lastInput: now, lightAt: 0, fullAt: now - 2 * min })).toBeNull());
  it("light after 15 minutes", () => expect(pickAutoSync({ now, lastInput: now, lightAt: now - LIGHT_EVERY_MS, fullAt: now - 30 * min })).toBe("light"));
  it("no light sync at 14 minutes", () => expect(pickAutoSync({ now, lastInput: now, lightAt: now - 14 * min, fullAt: now - 60 * min })).toBeNull());
  it("full again after 3 hours", () => expect(pickAutoSync({ now, lastInput: now, lightAt: now - min, fullAt: now - FULL_EVERY_MS })).toBe("full"));
  it("never while idle", () => expect(pickAutoSync({ now, lastInput: now - IDLE_AFTER_MS - 1, lightAt: 0, fullAt: 0 })).toBeNull());
  it("at most 4 light + 1 full per active hour", () => {
    let lightAt = 0, fullAt = 0, light = 0, full = 0;
    for (let t = now; t < now + 60 * min; t += min) {
      const k = pickAutoSync({ now: t, lastInput: t, lightAt, fullAt });
      if (k === "full") { full++; fullAt = t; }
      if (k === "light") { light++; lightAt = t; }
    }
    expect(full).toBe(1);
    expect(light).toBeLessThanOrEqual(4);
  });
});
