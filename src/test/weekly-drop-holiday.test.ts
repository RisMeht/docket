import { describe, expect, it } from "vitest";
import { ICON_STYLES, SHOP, WEEKLY_DROP_OFF, dropPrice, itemById, priceFor, weeklyDrop } from "@/lib/rewards/catalog";
import { ADVENT, HOLIDAY } from "@/lib/rewards/holiday";
import { sellValue } from "@/lib/rewards/sell";
import { ICON_ART } from "@/components/rewards/fluent";
import { countdown } from "@/components/rewards/weekly-drop";

describe("weekly drop", () => {
  it("is three different kinds of piece, the same all week, new next week", () => {
    const mon = weeklyDrop("2026-12-07");
    const sun = weeklyDrop("2026-12-13");
    const next = weeklyDrop("2026-12-14");
    expect(mon.items).toHaveLength(3);
    expect(new Set(mon.items.map((i) => i.kind)).size).toBe(3);
    expect(sun.items.map((i) => i.id)).toEqual(mon.items.map((i) => i.id));
    expect(next.items.map((i) => i.id)).not.toEqual(mon.items.map((i) => i.id));
  });

  it("never drops holiday, numbered, drop, pass or gift pieces", () => {
    for (let w = 0; w < 30; w++) {
      const day = new Date(Date.UTC(2026, 11, 7 + w * 7)).toISOString().slice(0, 10);
      for (const i of weeklyDrop(day).items) {
        expect(i.holiday || i.supply || i.drop || i.pass || i.giftOnly || i.guideOnly).toBeFalsy();
        expect(i.price).toBeGreaterThanOrEqual(200);
      }
    }
  });

  it("charges the drop price only in its week", () => {
    const [piece] = weeklyDrop("2026-12-09").items;
    expect(priceFor(piece, "2026-12-09")).toBe(dropPrice(piece));
    expect(dropPrice(piece)).toBeLessThan(piece.price);
    const later = weeklyDrop("2026-12-30").items.some((i) => i.id === piece.id);
    if (!later) expect(priceFor(piece, "2026-12-30")).toBe(piece.price);
  });

  it("says Last chance only in the final 24 hours", () => {
    const d = weeklyDrop("2026-12-09");
    expect(weeklyDrop("2026-12-09", d.endsAt - 2 * 86_400_000).lastChance).toBe(false);
    expect(weeklyDrop("2026-12-09", d.endsAt - 3_600_000).lastChance).toBe(true);
    expect(d.endsAt - d.startsAt).toBe(7 * 86_400_000);
  });

  it("buying in the drop and selling back right away never makes gems", () => {
    const fresh = new Date().toISOString();
    for (const i of SHOP.filter((x) => x.price >= 200)) expect(sellValue(i, fresh)).toBeLessThanOrEqual(dropPrice(i));
    expect(WEEKLY_DROP_OFF).toBeLessThan(0.2);
  });

  it("counts down in days, hours and minutes", () => {
    expect(countdown(2 * 86_400_000 + 4 * 3_600_000, 0)).toBe("2d 4h");
    expect(countdown(5 * 3_600_000 + 12 * 60_000, 0)).toBe("5h 12m");
    expect(countdown(30_000, 0)).toBe("1m");
  });
});

describe("holiday set", () => {
  it("every advent door's piece exists", () => {
    for (const r of Object.values(ADVENT)) if (r.item) expect(itemById(r.item)).toBeTruthy();
  });

  it("holiday icons use art that matches their name", () => {
    // No Fluent candy cane, gingerbread, ornament, snow globe or wreath:
    // those must fall back to their own drawings, not a stand-in emoji.
    for (const id of ["icon-candycane", "icon-gingerbread", "icon-ornament", "icon-snowglobe", "icon-wreath"]) {
      expect(ICON_ART[id]).toBeUndefined();
      expect(ICON_STYLES[id]?.art).toBeTruthy();
    }
  });

  it("has an end date after it starts", () => {
    expect(HOLIDAY.ends > HOLIDAY.starts).toBe(true);
  });
});
