import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { weeklyDrop, SETS, bundlePrice, featuredSet, offersFor, setPieces, DROPS, FLAME_SKINS, GLOWS, GLOW_LIGHTS, ICON_STYLES, MYSTERY_POOL, PRICE_TIERS, SHOP, availability, collectionScore, forSale, inRotation, itemById, pickWeighted, priceFor, rarityOf, rotates } from "./catalog";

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
      if (i.kind === "glow") { expect(GLOWS[i.id], i.id).toBeTruthy(); expect(GLOW_LIGHTS[i.id], i.id).toHaveLength(3); }
      if (i.kind === "frame") expect(css.includes(`.${i.id}::before`), i.id).toBe(true);
      if (i.kind === "effect") expect(css.includes(`[data-fx="${i.id}"]`), i.id).toBe(true);
      if (i.kind === "sound") expect(sounds.includes(`"${i.id}"`), i.id).toBe(true);
    }
  });
  it("keeps Guide and gift items out of the mystery box, and charges one price every day", () => {
    expect(MYSTERY_POOL().some((i) => i.guideOnly || i.giftOnly)).toBe(false);
    for (const d of ["2026-10-21", "2026-10-22", "2027-01-01"]) {
      // One price for everyone; only this week's drop pieces differ, and only that week.
      const drop = new Set(weeklyDrop(d).items.map((i) => i.id));
      for (const item of SHOP.filter((i) => i.price > 0).slice(0, 40)) {
        expect(priceFor(item, d, "user-a")).toBe(priceFor(item, d, "user-b"));
        if (!drop.has(item.id)) expect(priceFor(item, d, "user-a")).toBe(item.price);
      }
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
    expect(itemById("title-goat")!.price).toBe(2400);
    // Rewards 3: four prices, nothing in between, and no level gates.
    for (const i of SHOP) if (i.price > 0 && i.kind !== "freeze") expect(PRICE_TIERS as readonly number[], i.id).toContain(i.price);
    expect(SHOP.some((i) => i.minLevel)).toBe(false);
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
  it("sells limited drops only in their window, retires titles and boosts (profile pictures are back), and keeps the rest always open", () => {
    const mythic = itemById("flame-frostbite")!;
    const at = (d: string) => new Date(`${d}T20:00:00Z`).getTime();
    expect(availability(mythic, "2026-11-15", { now: at("2026-11-15") })).toEqual({ ok: false, reason: "Not out yet" });
    expect(availability(mythic, "2026-11-20", { now: at("2026-11-20") })).toEqual({ ok: true });
    expect(availability(mythic, "2026-12-02", { now: at("2026-12-02") })).toEqual({ ok: false, reason: "Gone for good" });
    for (const id of ["title-goat", "mystery", "boost-rush", "perk-stash"]) expect(forSale(itemById(id)!), id).toBe(false);
    expect(forSale(itemById("icon-spark")!)).toBe(true);
    expect(SHOP.filter((i) => forSale(i) && i.price > 0).length).toBeGreaterThan(150);
    for (const i of SHOP.filter((x) => forSale(x) && !x.holiday && !x.drop && !x.event)) expect(availability(i, "2026-11-19").ok, i.id).toBe(true);
    for (const i of SHOP.filter((x) => x.drop)) expect(DROPS.some((d) => d.id === i.drop), i.id).toBe(true);
  });
  it("sells holiday pieces in gems, only through the season", () => {
    const tinsel = itemById("frame-tinsel")!;
    expect(tinsel.price).toBeGreaterThan(0);
    expect(availability(tinsel, "2026-12-10").ok).toBe(true);
    expect(availability(tinsel, "2027-02-01").ok).toBe(false);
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

describe("sets, bundles and offers", () => {
  it("gives every set five or more pieces and a free Legendary title", () => {
    for (const set of SETS) {
      expect(setPieces(set.id).length, set.id).toBeGreaterThanOrEqual(5);
      const reward = itemById(set.reward)!;
      expect(reward.setReward).toBe(set.id);
      expect(reward.rarity).toBe("legendary");
      expect(reward.price).toBe(0);
    }
  });
  it("prices a bundle at 20% off only what you don't own", () => {
    const set = SETS[0];
    const all = bundlePrice(set.id, []);
    expect(all.price).toBeLessThan(all.full);
    expect(all.price).toBe(Math.round((all.full * 0.8) / 10) * 10);
    const one = setPieces(set.id)[0].id;
    expect(bundlePrice(set.id, [one]).pieces.length).toBe(all.pieces.length - 1);
    expect(featuredSet("2026-11-16").id).toBe(featuredSet("2026-11-22").id);
  });
  it("still picks six offers per student per day (no longer discounted)", () => {
    const a = offersFor("user-a", "2026-11-17");
    expect(a).toHaveLength(6);
    expect(offersFor("user-a", "2026-11-17")).toEqual(a);
    for (const o of a) expect(priceFor(itemById(o.id)!, "2026-11-17", "user-a")).toBe(itemById(o.id)!.price);
  });
});
