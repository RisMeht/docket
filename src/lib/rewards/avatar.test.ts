import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, earnedPiece, sanitizeAvatar, shownAvatar, subjectCountsSince, subjectOf, unownedParts } from "@/lib/rewards/avatar";
import { CHEST, chestPrize, chestState, chestTier } from "@/lib/rewards/daily";
import { AVATAR_ITEMS, isEarnable } from "@/lib/rewards/catalog";
import { BADGES } from "@/lib/rewards/engine";

describe("avatar", () => {
  it("matches class names to subjects", () => {
    expect(subjectOf("AP Calculus BC")).toBe("math");
    expect(subjectOf("Honors Chemistry")).toBe("science");
    expect(subjectOf("Spanish 3")).toBe("english");
    expect(subjectOf("Ceramics")).toBe("art");
    expect(subjectOf("PE 9")).toBe("sports");
    expect(subjectOf("Advisory")).toBeNull();
  });
  it("counts only work finished since Rewards started", () => {
    const c = subjectCountsSince([
      { course: "Algebra 2", done: true, at: "2026-11-20T10:00:00Z" },
      { course: "Algebra 2", done: true, at: "2026-10-01T10:00:00Z" },
      { course: "Algebra 2", done: false, at: null },
      { course: "Biology", done: true, at: "2026-11-21T10:00:00Z" },
    ], "2026-11-01T00:00:00Z");
    expect(c.math).toBe(1);
    expect(c.science).toBe(1);
  });
  it("earned pieces: class counts and awards", () => {
    const goggles = AVATAR_ITEMS.find((i) => i.id === "av-acc-goggles")!;
    const halo = AVATAR_ITEMS.find((i) => i.id === "av-hat-halo")!;
    const ctx = { badges: new Set(["perfect-20"]), subjects: { science: 3, art: 0, math: 0, english: 0, sports: 0 } };
    expect(earnedPiece(goggles, ctx)).toBe(true);
    expect(earnedPiece(halo, ctx)).toBe(true);
    expect(earnedPiece(goggles, { ...ctx, subjects: { ...ctx.subjects, science: 2 } })).toBe(false);
  });
  it("every award piece points at a real award", () => {
    const ids = new Set(BADGES.map((b) => b.id));
    for (const i of AVATAR_ITEMS.filter((x) => x.badge)) expect(ids.has(i.badge!)).toBe(true);
    for (const i of AVATAR_ITEMS.filter((x) => x.price === 0 && !x.giftOnly)) expect(isEarnable(i)).toBe(true);
  });
  it("refuses parts you don't own and swaps them back", () => {
    const raw = { ...DEFAULT_AVATAR, hair: "av-hair-mohawk", hat: "av-hat-crown", skin: "#123456" };
    expect(unownedParts(raw, () => false)).toEqual(["av-hair-mohawk", "av-hat-crown"]);
    const clean = sanitizeAvatar(raw, (id) => id === "av-hat-crown");
    expect(clean.hair).toBe(DEFAULT_AVATAR.hair);
    expect(clean.hat).toBe("av-hat-crown");
    expect(clean.skin).toBe(DEFAULT_AVATAR.skin);
  });
  it("shows the avatar only when it's switched on", () => {
    expect(shownAvatar({ avatar: DEFAULT_AVATAR })).toEqual(DEFAULT_AVATAR);
    expect(shownAvatar({ avatar: DEFAULT_AVATAR, avatarPic: false })).toBeNull();
    expect(shownAvatar(null)).toBeNull();
  });
});

describe("daily chest", () => {
  it("upgrades with the streak", () => {
    expect(chestTier(0)).toBe("wood");
    expect(chestTier(3)).toBe("silver");
    expect(chestTier(7)).toBe("gold");
  });
  it("opens once a day, after finishing something", () => {
    expect(chestState(0, "2026-11-24", null)).toBe("locked");
    expect(chestState(1, "2026-11-24", null)).toBe("ready");
    expect(chestState(1, "2026-11-24", { day: "2026-11-24" })).toBe("opened");
    expect(chestState(1, "2026-11-25", { day: "2026-11-24" })).toBe("ready");
  });
  it("gives the same prize for the same day, within the tier's range", () => {
    const a = chestPrize("u1", "2026-11-24", "gold", []);
    expect(chestPrize("u1", "2026-11-24", "gold", [])).toEqual(a);
    expect(a.item).toBeNull();
    expect(a.gems).toBeGreaterThanOrEqual(CHEST.gold.min - 5);
    expect(a.gems).toBeLessThanOrEqual(CHEST.gold.max + 5);
    let items = 0;
    for (let d = 1; d <= 200; d++) if (chestPrize(`u${d}`, "2026-11-24", "gold", ["av-hat-cap"]).item) items++;
    expect(items).toBeGreaterThan(20);
    expect(items).toBeLessThan(90);
  });
});

describe("Adventurer art", () => {
  it("draws every hair, and every expression uses real Adventurer parts", async () => {
    const { createAvatar } = await import("@dicebear/core");
    const adv = await import("@dicebear/adventurer");
    const { HAIR_ART, FACE_PARTS, EYE_IDS, BROW_IDS, MOUTH_IDS, ACC_GLASSES, ACC_PIN, adventurerOptions } = await import("@/lib/rewards/avatar-map");
    const { FREE } = await import("@/lib/rewards/avatar");
    const hairs = adv.schema.properties!.hair as { items: { enum: string[] } };
    // Every Adventurer hairstyle is used exactly once.
    expect(new Set(Object.values(HAIR_ART)).size).toBe(Object.values(HAIR_ART).length);
    expect(Object.values(HAIR_ART).sort()).toEqual([...hairs.items.enum].sort());
    // Every hair a student can pick has art.
    for (const id of [...FREE.hair, ...AVATAR_ITEMS.filter((i) => i.part === "hair").map((i) => i.id)]) expect(HAIR_ART[id], id).toBeTruthy();
    for (const f of Object.values(FACE_PARTS)) {
      expect(EYE_IDS).toContain(f.eyes);
      expect(BROW_IDS).toContain(f.eyebrows);
      expect(MOUTH_IDS).toContain(f.mouth);
    }
    // Pins point at art that exists in public/shop-art.
    const fs = await import("node:fs");
    for (const name of Object.values(ACC_PIN)) expect(fs.existsSync(`public/shop-art/${name}.png`), name).toBe(true);
    const svg = createAvatar(adv, adventurerOptions({ ...DEFAULT_AVATAR, acc: Object.keys(ACC_GLASSES)[0] }) as never).toString();
    expect(svg).toContain("<svg");
  });
});
