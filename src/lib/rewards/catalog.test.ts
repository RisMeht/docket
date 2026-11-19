import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DROPS, FLAME_SKINS, GLOWS, ICON_STYLES, MYSTERY_POOL, SHOP, availability, collectionScore, currentDrop, dealOfDay, dropStart, inRotation, itemById, pickWeighted, priceFor, rarityOf, rotates } from "./catalog";

const css = readFileSync("src/app/globals.css", "utf8");
const sounds = readFileSync("src/lib/rewards/sounds.ts", "utf8");

describe("shop catalog", () => {
  it("has unique ids", () => {
    const ids = SHOP.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("can draw or play every item", () => {
    for (const i of SHOP) {
      if (i.kind === "icon") expect(ICON_STYLES[i.id], i.id).toBeTruthy();
      if (i.kind === "flame") expect(FLAME_SKINS[i.id], i.id).toBeTruthy();
      if (i.kind === "glow") expect(GLOWS[i.id], i.id).toBeTruthy();
      if (i.kind === "frame") expect(css.includes(`.${i.id}::before`), i.id).toBe(true);
      if (i.kind === "effect") expect(css.includes(`[data-fx="${i.id}"]`), i.id).toBe(true);
      if (i.kind === "sound") expect(sounds.includes(`"${i.id}"`), i.id).toBe(true);
    }
  });
  it("keeps Guide and gift items out of the mystery box and deals", () => {
    expect(MYSTERY_POOL().some((i) => i.guideOnly || i.giftOnly)).toBe(false);
    for (const d of ["2026-10-21", "2026-10-22", "2027-01-01"]) {
      const deal = dealOfDay(d)!;
      const item = SHOP.find((i) => i.id === deal.id)!;
      expect(deal.price).toBeLessThan(item.price);
      expect(priceFor(item, d)).toBe(deal.price);
    }
    expect(rarityOf(SHOP.find((i) => i.id === "title-guide")!)).toBe("guide");
  });
});

describe("the economy", () => {
  it("prices every sold item by rarity, rarer always costing more on average", () => {
    const avg = (r: string) => {
      const xs = SHOP.filter((i) => i.rarity === r && !i.drop && i.kind !== "perk" && i.kind !== "freeze" && i.kind !== "mystery");
      return xs.reduce((n, i) => n + i.price, 0) / xs.length;
    };
    for (const i of SHOP) if (i.price > 0) expect(i.rarity, i.id).toBeTruthy();
    expect(avg("common")).toBeLessThan(avg("rare"));
    expect(avg("rare")).toBeLessThan(avg("epic"));
    expect(avg("epic")).toBeLessThan(avg("legendary"));
    expect(itemById("title-goat")!.price).toBeGreaterThanOrEqual(3000);
  });
  it("rotates Epic and Legendary pieces by week, the same for everyone", () => {
    const rot = SHOP.filter(rotates);
    expect(rot.length).toBeGreaterThan(10);
    const inWeek = rot.filter((i) => inRotation(i, "2026-11-19")).length;
    expect(inWeek).toBeGreaterThan(rot.length / 6);
    expect(inWeek).toBeLessThan(rot.length * 0.6);
    // Same week, same answer, whatever the day.
    for (const i of rot) expect(inRotation(i, "2026-11-16")).toBe(inRotation(i, "2026-11-22"));
    // Common and Rare never leave.
    expect(SHOP.filter((i) => i.rarity === "common" && !i.drop).every((i) => inRotation(i, "2026-11-19"))).toBe(true);
  });
  it("runs drops on their dates, with Guides in early and Guide pieces for Guides", () => {
    const frost = DROPS[0];
    const t = dropStart(frost);
    expect(currentDrop(t + 1000)?.drop.id).toBe(frost.id);
    expect(currentDrop(t - 3600_000)?.open).toBe(false);
    expect(currentDrop(t - 3600_000, 48)).toMatchObject({ open: true, early: true });
    const mythic = itemById("flame-frostbite")!;
    expect(availability(mythic, "2026-11-15", { now: t - 3600_000 }).ok).toBe(false);
    expect(availability(mythic, "2026-11-15", { now: t - 3600_000, earlyHours: 48 }).ok).toBe(true);
    expect(availability(mythic, "2027-03-01", { now: Date.parse("2027-03-01") })).toEqual({ ok: false, reason: "Gone for good" });
    const guidePiece = itemById("glow-hoarfrost")!;
    expect(availability(guidePiece, "2026-11-20", { now: t + 1000 }).ok).toBe(false);
    expect(availability(guidePiece, "2026-11-20", { now: t + 1000, guide: true }).ok).toBe(true);
    for (const i of SHOP.filter((x) => x.drop)) expect(DROPS.some((d) => d.id === i.drop), i.id).toBe(true);
  });
  it("keeps drop pieces out of the mystery box and weights the box by rarity", () => {
    expect(MYSTERY_POOL().some((i) => i.drop)).toBe(false);
    const pool = MYSTERY_POOL();
    expect(pickWeighted(pool, { legendary: 100 }, 0.5, 0.5)!.rarity).toBe("legendary");
    expect(pickWeighted(pool, { common: 50, legendary: 50 }, 0.1, 0.5)!.rarity).toBe("common");
    expect(pickWeighted([], { common: 1 }, 0.5, 0.5)).toBeNull();
  });
  it("scores rarer collections higher", () => {
    expect(collectionScore(["flame-frostbite"])).toBe(100);
    expect(collectionScore(["icon-spark", "icon-spark"])).toBe(1);
    expect(collectionScore(["title-goat"])).toBeGreaterThan(collectionScore(["icon-spark", "icon-heart", "frame-sky"]));
  });
});
