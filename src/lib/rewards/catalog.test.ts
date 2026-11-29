import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SETS, bundlePrice, featuredSet, offersFor, setPieces, DROPS, FLAME_SKINS, GLOWS, GLOW_LIGHTS, ICON_STYLES, MYSTERY_POOL, SHOP, availability, collectionScore, currentDrop, dealOfDay, dropStart, inRotation, itemById, pickWeighted, priceFor, rarityOf, rotates } from "./catalog";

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
  it("picks a daily shop of six per student per day: two avatar pieces, at least one Epic or better", () => {
    const a = offersFor("user-a", "2026-11-17");
    expect(a).toHaveLength(6);
    expect(offersFor("user-a", "2026-11-17")).toEqual(a);
    expect(offersFor("user-a", "2026-11-18")).not.toEqual(a);
    expect(a.filter((o) => itemById(o.id)!.kind === "avatar")).toHaveLength(2);
    expect(offersFor("user-b", "2026-11-17")).not.toEqual(a);
    expect(a.some((o) => ["epic", "legendary"].includes(itemById(o.id)!.rarity!))).toBe(true);
    for (const o of a) {
      expect(o.price).toBeLessThan(itemById(o.id)!.price);
      expect(priceFor(itemById(o.id)!, "2026-11-17", "user-a")).toBeLessThanOrEqual(o.price);
      // Out of rotation or not, an offer can be bought.
      expect(availability(itemById(o.id)!, "2026-11-17", { userId: "user-a" }).ok).toBe(true);
    }
  });
});
