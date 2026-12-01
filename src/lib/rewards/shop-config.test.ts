import { afterEach, describe, expect, it } from "vitest";
import { BANNERS, SHOP, itemById } from "@/lib/rewards/catalog";
import { applyShopConfig, catalogValue, EMPTY_SHOP_CONFIG, normalizeShopConfig, publicShopConfig } from "@/lib/rewards/shop-config";
import { collectionOf, CUSTOM_COLLECTIONS, featuredCollections, weeklyPicks, shopVisible } from "@/lib/rewards/shop";

const banner = { id: "cx-aurora-test", kind: "banner", name: "Aurora", desc: "", price: 800, rarity: "epic", colors: ["#112233", "#44aa88"], draft: false } as const;

describe("Shop setup from the admin", () => {
  afterEach(() => applyShopConfig(EMPTY_SHOP_CONFIG));

  it("drops anything malformed", () => {
    const c = normalizeShopConfig({
      overrides: { "frame-graphite": { price: 123, rarity: "nope", starts: "soon", hidden: true } },
      items: [{ ...banner, id: "bad id" }, { ...banner, colors: ["red"] }, banner],
      collections: [{ id: "cc-x1", name: "", items: [] }],
    });
    expect(c.overrides["frame-graphite"]).toEqual({ starts: null, hidden: true });
    expect(c.items.map((i) => i.id)).toEqual(["cx-aurora-test"]);
    expect(c.collections).toEqual([]);
  });

  it("layers overrides, pieces and collections on, and takes them off again", () => {
    const g = itemById("frame-graphite")!;
    const was = g.price;
    applyShopConfig(normalizeShopConfig({ overrides: { "frame-graphite": { price: 2400, collection: "campus" } }, items: [banner], collections: [{ id: "cc-spring", name: "Spring", kind: "core", items: ["cx-aurora-test"], draft: false }] }));
    expect(g.price).toBe(2400);
    expect(catalogValue(g, "price")).toBe(was);
    expect(itemById("cx-aurora-test")?.price).toBe(800);
    expect(BANNERS["cx-aurora-test"]).toContain("#44aa88");
    expect(collectionOf(itemById("cx-aurora-test")!)).toBe("cc-spring");
    // Applying again is a no-op, and an empty setup restores the catalog.
    applyShopConfig(EMPTY_SHOP_CONFIG);
    expect(g.price).toBe(was);
    expect(g.collection).toBeUndefined();
    expect(SHOP.some((i) => i.id === "cx-aurora-test")).toBe(false);
    expect(CUSTOM_COLLECTIONS).toHaveLength(0);
  });

  it("keeps drafts to admins", () => {
    const cfg = normalizeShopConfig({ items: [{ ...banner, draft: true }] });
    expect(publicShopConfig(cfg).items).toEqual([]);
    applyShopConfig(cfg);
    expect(itemById("cx-aurora-test")).toBeUndefined();
    applyShopConfig(cfg, { admin: true });
    expect(shopVisible(itemById("cx-aurora-test")!, true)).toBe(true);
    expect(shopVisible(itemById("cx-aurora-test")!, false)).toBe(false);
  });

  it("shows the same week to everyone, with no repeats", () => {
    const a = weeklyPicks("2026-12-02").map((i) => i.id);
    expect(weeklyPicks("2026-12-06").map((i) => i.id)).toEqual(a);
    expect(new Set(a).size).toBe(a.length);
    expect(featuredCollections("2026-12-02").length).toBeGreaterThan(0);
  });

  it("keeps uploaded pictures and award unlocks, and drops bad ones", () => {
    const c = normalizeShopConfig({
      overrides: { "aa-hat-fedora": { badge: "streak-7" }, "frame-graphite": { badge: "not-an-award" } },
      items: [
        { ...banner, image: "/api/shop/asset/abc12345xyz", badge: "streak-7" },
        { ...banner, id: "cx-bad-pic", image: "https://evil.example/x.png" },
      ],
    });
    expect(c.overrides["aa-hat-fedora"].badge).toBe("streak-7");
    expect(c.overrides["frame-graphite"]?.badge ?? null).toBeNull();
    expect(c.items[0].image).toBe("/api/shop/asset/abc12345xyz");
    expect(c.items[1].image ?? null).toBeNull();
    applyShopConfig(c);
    const earned = itemById("cx-aurora-test")!;
    expect(earned.price).toBe(0);
    expect(earned.badge).toBe("streak-7");
    expect(itemById("aa-hat-fedora")!.price).toBe(0);
    expect(itemById("aa-hat-fedora")!.badge).toBe("streak-7");
  });
});
