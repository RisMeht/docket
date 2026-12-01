import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, FREE, ITEM_ART, BACKDROPS, earnedPiece, sanitizeAvatar, shownAvatar, subjectCountsSince, subjectOf, unownedParts, upgradeAvatar } from "@/lib/rewards/avatar";
import { RETIRED_AVATAR } from "@/lib/rewards/avatar-map";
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
    const lab = AVATAR_ITEMS.find((i) => i.id === "aa-bg-lab")!;
    const halo = AVATAR_ITEMS.find((i) => i.id === "aa-bg-halo")!;
    const ctx = { badges: new Set(["perfect-20"]), subjects: { science: 8, art: 0, math: 0, english: 0, sports: 0 } };
    expect(earnedPiece(lab, ctx)).toBe(true);
    expect(earnedPiece(halo, ctx)).toBe(true);
    expect(earnedPiece(lab, { ...ctx, subjects: { ...ctx.subjects, science: 7 } })).toBe(false);
  });
  it("every award piece points at a real award", () => {
    const ids = new Set(BADGES.map((b) => b.id));
    for (const i of AVATAR_ITEMS.filter((x) => x.badge)) expect(ids.has(i.badge!)).toBe(true);
    for (const i of AVATAR_ITEMS.filter((x) => x.price === 0 && !x.giftOnly)) expect(isEarnable(i)).toBe(true);
  });
  it("refuses parts you don't own or that don't fit, and swaps them back", () => {
    const part = (id: string) => AVATAR_ITEMS.find((i) => i.id === id)?.part;
    const raw = { ...DEFAULT_AVATAR, hair: "aa-hair-mullet", hat: "aa-hat-fedora", skin: "#123456" };
    expect(unownedParts(raw, () => false)).toEqual(["aa-hair-mullet", "aa-hat-fedora"]);
    const clean = sanitizeAvatar(raw, (id) => id === "aa-hat-fedora", part);
    expect(clean.hair).toBe(DEFAULT_AVATAR.hair);
    expect(clean.hat).toBe("aa-hat-fedora");
    expect(clean.skin).not.toBe("#123456");
    // A piece only goes in its own slot, even if you own it.
    expect(sanitizeAvatar({ ...DEFAULT_AVATAR, hat: "aa-hair-mullet" }, () => true, part).hat).toBeNull();
  });
  it("shows the avatar only when it's switched on", () => {
    expect(shownAvatar({ avatar: DEFAULT_AVATAR })).toEqual(upgradeAvatar(DEFAULT_AVATAR));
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

describe("Docket character art", () => {
  it("every piece has art, and every piece looks different", async () => {
    const { characterSvg } = await import("@/components/rewards/avatar-art");
    const base = { ...DEFAULT_AVATAR, hat: null, glasses: null, beard: null };
    const seen = new Map<string, string>();
    const pieces: [string, string][] = [
      ...(Object.entries(FREE) as [string, string[]][]).flatMap(([p, ids]) => ids.map((id) => [p, id] as [string, string])),
      ...AVATAR_ITEMS.map((i) => [i.part!, i.id] as [string, string]),
    ];
    for (const [part, id] of pieces) {
      if (part === "bg") {
        expect(BACKDROPS[id], `${id} has no backdrop`).toBeDefined();
        continue;
      }
      if (!FREE[part as keyof typeof FREE].includes(id)) expect(ITEM_ART[id], `${id} has no art`).toBeDefined();
      if ((base as Record<string, unknown>)[part] === id) continue;
      const svg = characterSvg(upgradeAvatar({ ...base, [part]: id }));
      expect(svg, `${part} ${id} draws nothing new`).not.toBe(characterSvg(upgradeAvatar(base)));
      const dup = seen.get(svg);
      expect(dup, `${id} looks the same as ${dup}`).toBeUndefined();
      seen.set(svg, id);
    }
  });
  it("reads older saves the new way, and refunds what it can't draw", () => {
    const old = { skin: "#ffe0c4", hairColor: "#3b2416", hair: "av-hair-afro", face: "wink", outfit: "tee", outfitColor: "#ef4444", hat: "av-hat-crown", acc: "av-acc-roundglasses", bg: "mint" };
    const a = upgradeAvatar(old);
    expect(a.v).toBe(2);
    expect(a.hair).toBe("fro");
    expect(a.glasses).toBe("round");
    expect(a.eyes).toBe("wink");
    expect(a.hat).toBeNull();
    expect(a.bg).toBe("mint");
    expect(FREE.outfit).toContain(a.outfit);
    // Every bought piece from before has a refund, and nothing sold now does.
    for (const id of ["av-hair-afro", "av-fit-varsity", "av-hat-wizard", "av-bg-galaxy"]) expect(RETIRED_AVATAR[id], id).toBeGreaterThan(0);
    for (const i of AVATAR_ITEMS) expect(RETIRED_AVATAR[i.id], i.id).toBeUndefined();
  });
});
