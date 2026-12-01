import { describe, expect, it } from "vitest";
import { sellShare, sellValue, sellable } from "@/lib/rewards/sell";
import type { ShopItem } from "@/lib/rewards/catalog";

const piece = (o: Partial<ShopItem> = {}) => ({ id: "x", kind: "frame", name: "X", desc: "", price: 300, ...o }) as ShopItem;
const day = 86_400_000;
const now = Date.parse("2026-12-01T00:00:00Z");

describe("selling back", () => {
  it("pays more the sooner you sell", () => {
    expect(sellValue(piece(), new Date(now - day).toISOString(), now)).toBe(240);
    expect(sellValue(piece(), new Date(now - 3 * day).toISOString(), now)).toBe(175);
    expect(sellValue(piece(), new Date(now - 90 * day).toISOString(), now)).toBe(75);
    expect(sellValue(piece(), null, now)).toBe(75);
    expect(sellShare(new Date(now - 31 * day).toISOString(), now)).toBeCloseTo(0.425, 2);
  });
  it("never sells earned, numbered or consumable pieces", () => {
    expect(sellable(piece({ price: 0 }))).toBe(false);
    expect(sellable(piece({ supply: 20 }))).toBe(false);
    expect(sellable(piece({ kind: "freeze" }))).toBe(false);
    expect(sellable(piece({ kind: "pet" }))).toBe(false);
    expect(sellValue(piece({ drop: "d1" }), null, now)).toBe(0);
  });
});
