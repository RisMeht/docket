import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, HOME_WIDGETS, normalizePrefs } from "@/lib/admin-prefs";
import { resolveView } from "@/components/admin/nav";

describe("admin prefs", () => {
  it("falls back to defaults for junk", () => {
    expect(normalizePrefs({ nope: 1 }).home.order).toEqual(DEFAULT_PREFS.home.order);
  });
  it("keeps the saved order and adds widgets it didn't know about", () => {
    const p = normalizePrefs({ ...DEFAULT_PREFS, home: { order: ["pages", "pulse"], hidden: ["pulse"] } });
    expect(p.home.order.slice(0, 2)).toEqual(["pages", "pulse"]);
    expect(p.home.order).toHaveLength(HOME_WIDGETS.length);
    expect(p.home.hidden).toEqual(["pulse"]);
  });
});

describe("admin views", () => {
  it("keeps old deep links working", () => {
    expect(resolveView("live").id).toBe("watch");
    expect(resolveView("users").area).toBe("people");
    expect(resolveView("bogus").id).toBe("overview");
  });
});
