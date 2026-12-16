import { describe, expect, it } from "vitest";
import { SIMPLE_MODE_SINCE, breaksWithSimple, modeFromPayload, modePatch, resolveMode } from "@/lib/fun-mode";

const OLD = "2026-09-01T00:00:00.000Z";
const NEW = new Date(Date.parse(SIMPLE_MODE_SINCE) + 86_400_000);

describe("Simple or Fun", () => {
  it("a new account is Simple until it chooses", () => {
    expect(resolveMode(null, NEW)).toEqual({ fun: false, chosen: false });
    expect(resolveMode({ enabled: true }, NEW)).toEqual({ fun: false, chosen: false });
  });

  it("an existing account keeps what it had until it answers", () => {
    expect(resolveMode(null, OLD)).toEqual({ fun: true, chosen: false });
    expect(resolveMode({ enabled: true }, OLD)).toEqual({ fun: true, chosen: false });
    expect(resolveMode({ enabled: false }, OLD)).toEqual({ fun: false, chosen: false });
  });

  it("a saved choice always wins", () => {
    expect(resolveMode({ enabled: true, modeChosen: "2026-12-20" }, NEW)).toEqual({ fun: true, chosen: true });
    expect(resolveMode({ enabled: false, modeChosen: "2026-12-20" }, OLD)).toEqual({ fun: false, chosen: true });
  });

  it("switching to Simple freezes the streak, and Fun turns that stretch into a break", () => {
    const start: { enabled: boolean; simpleSince?: string; breaks: { start: string; end: string }[] } = { enabled: true, breaks: [] };
    const simple = modePatch(start, false, "2026-12-20");
    expect(simple).toMatchObject({ enabled: false, modeChosen: "2026-12-20", simpleSince: "2026-12-20" });
    expect(breaksWithSimple(simple, "2026-12-27")).toEqual([{ start: "2026-12-20", end: "2026-12-27" }]);
    // Choosing Simple again doesn't move the start of the frozen stretch.
    expect(modePatch(simple, false, "2026-12-22").simpleSince).toBe("2026-12-20");
    const fun = modePatch(simple, true, "2026-12-28");
    expect(fun.simpleSince).toBeUndefined();
    expect(fun.breaks).toEqual([{ start: "2026-12-20", end: "2026-12-28" }]);
    expect(breaksWithSimple(fun, "2026-12-29")).toEqual([{ start: "2026-12-20", end: "2026-12-28" }]);
  });

  it("nobody loses anything: the patch only touches the mode fields", () => {
    const prefs = { enabled: true, breaks: [], wishlist: ["a"], holiday: { spent: 3, advent: [1], extra: 0 } };
    const out = modePatch(prefs, false, "2026-12-20");
    expect(out.wishlist).toEqual(["a"]);
    expect(out.holiday).toEqual(prefs.holiday);
  });

  it("reads the newest choice from an /api/rewards answer", () => {
    expect(modeFromPayload({ state: null, mode: { fun: false, chosen: false } })).toEqual({ fun: false, chosen: false });
    expect(modeFromPayload({ state: { prefs: { enabled: true, modeChosen: "2026-12-20" } }, mode: { fun: false, chosen: false } })).toEqual({ fun: true, chosen: true });
    expect(modeFromPayload(undefined)).toEqual({ fun: true, chosen: false });
  });
});

describe("hidden pages (Settings > Features)", () => {
  it("are all on by default and only known pages can be hidden", async () => {
    const { parseDisplay } = await import("@/lib/display-settings");
    const { isPageHidden, extraPageOf } = await import("@/lib/extra-pages");
    expect(parseDisplay(null).hiddenPages).toEqual([]);
    expect(parseDisplay(JSON.stringify({ hiddenPages: ["notes", "today", 3] })).hiddenPages).toEqual(["notes"]);
    expect(extraPageOf("/notes?new=1")).toBe("notes");
    expect(isPageHidden("/notes", ["notes"])).toBe(true);
    expect(isPageHidden("/today", ["notes"])).toBe(false);
  });
});
