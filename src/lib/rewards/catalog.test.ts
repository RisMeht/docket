import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FLAME_SKINS, GLOWS, ICON_STYLES, MYSTERY_POOL, SHOP, dealOfDay, priceFor, rarityOf } from "./catalog";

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
