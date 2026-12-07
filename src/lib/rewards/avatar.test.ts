import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, FREE, BACKDROPS, MONO_COLORS, artValue, earnedPiece, sanitizeAvatar, shownAvatar, subjectCountsSince, subjectOf, unownedParts, upgradeAvatar } from "@/lib/rewards/avatar";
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
    const raw = { ...DEFAULT_AVATAR, head: "op-head-mohawk", acc: "op-acc-sunglasses", skin: "#123456" };
    expect(unownedParts(raw, () => false)).toEqual(["op-head-mohawk", "op-acc-sunglasses"]);
    const clean = sanitizeAvatar(raw, (id) => id === "op-acc-sunglasses", part);
    expect(clean.head).toBe(DEFAULT_AVATAR.head);
    expect(clean.acc).toBe("op-acc-sunglasses");
    expect(clean.skin).not.toBe("#123456");
    // A piece only goes in its own slot, even if you own it.
    expect(sanitizeAvatar({ ...DEFAULT_AVATAR, acc: "op-head-mohawk" }, () => true, part).acc).toBeNull();
    // Retired pieces fall back to free ones.
    expect(sanitizeAvatar({ ...DEFAULT_AVATAR, head: "aa-hair-mullet" }, () => true, part).head).toBe(DEFAULT_AVATAR.head);
  });
  it("shows the avatar only when it's switched on", () => {
    expect(shownAvatar({ avatar: DEFAULT_AVATAR })).toEqual(upgradeAvatar(DEFAULT_AVATAR));
    expect(shownAvatar({ avatar: DEFAULT_AVATAR, avatarPic: false })).toBeNull();
    expect(shownAvatar(null)).toBeNull();
  });
  it("initials replace the character and switching back restores it", () => {
    const character = { ...DEFAULT_AVATAR, head: "afro" };
    const pic = shownAvatar({ avatar: character, mono: "#111113" });
    expect(pic?.mono).toBe("#111113");
    expect(pic?.head).toBe("afro");
    // Shown even with the character switched off, or never made.
    expect(shownAvatar({ avatar: character, avatarPic: false, mono: "#3b6fe0" })?.mono).toBe("#3b6fe0");
    expect(shownAvatar({ mono: "#3b6fe0" })?.mono).toBe("#3b6fe0");
    // Back to the character: the same one, no initials.
    const back = shownAvatar({ avatar: character, mono: null });
    expect(back?.mono).toBeUndefined();
    expect(back?.head).toBe("afro");
    // Only our colors.
    expect(shownAvatar({ avatar: character, mono: "#123456" })?.mono).toBeUndefined();
    expect(MONO_COLORS.map((c) => c.name)).toContain("Black");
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
  it("every piece has art in its slot, and every piece looks different", async () => {
    const { characterSvg } = await import("@/components/rewards/avatar-art");
    const op = (await import("@dicebear/open-peeps")).schema.properties as Record<string, { items?: { enum?: string[] } }>;
    const values: Record<string, string[]> = { head: op.head.items!.enum!, face: op.face.items!.enum!, beard: op.facialHair.items!.enum!, acc: op.accessories.items!.enum! };
    const base = { ...DEFAULT_AVATAR, beard: null, acc: null };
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
      expect(values[part], `${id}`).toContain(artValue(id));
      const svg = characterSvg(upgradeAvatar({ ...base, [part]: id }));
      if ((base as Record<string, unknown>)[part] === id) continue;
      expect(svg, `${part} ${id} draws nothing new`).not.toBe(characterSvg(upgradeAvatar(base)));
      const dup = seen.get(svg);
      expect(dup, `${id} looks the same as ${dup}`).toBeUndefined();
      seen.set(svg, id);
    }
  });
  it("reads older saves the new way, and refunds what it can't draw", () => {
    const old = { skin: "#ffe0c4", hairColor: "#3b2416", hair: "av-hair-afro", face: "wink", outfit: "tee", outfitColor: "#ef4444", hat: "av-hat-crown", acc: "av-acc-roundglasses", bg: "mint" };
    const a = upgradeAvatar(old);
    expect(a.v).toBe(4);
    expect(a.bg).toBe("mint");
    expect(a.head).toBe(DEFAULT_AVATAR.head);
    // An Avataaars save keeps its colors and its (still sold) backdrop.
    const v2 = upgradeAvatar({ v: 2, skin: "#ae5d29", hair: "fro", hairColor: "#c93305", glasses: "round", beard: "beardMedium", eyes: "wink", outfit: "hoodie", outfitColor: "#5199e4", bg: "aa-bg-aurora" } as Record<string, unknown>);
    expect(v2).toMatchObject({ skin: "#ae5d29", hair: "#c93305", head: "afro", acc: "glasses", beard: "full2", face: "cheeky", bg: "aa-bg-aurora" });
    expect(v2.outfit).toMatch(/^#/);
    // Every bought piece from before has a refund, and nothing sold now does.
    for (const id of ["av-hair-afro", "av-fit-varsity", "av-hat-wizard", "av-bg-galaxy", "aa-hair-mullet", "aa-hat-fedora", "aa-tee-diamond"]) expect(RETIRED_AVATAR[id], id).toBeGreaterThan(0);
    for (const i of AVATAR_ITEMS) expect(RETIRED_AVATAR[i.id], i.id).toBeUndefined();
  });
});
