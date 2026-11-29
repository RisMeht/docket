import { describe, expect, it } from "vitest";
import { SECTIONS, SETTING_ENTRIES, searchSettings, sectionFor } from "@/lib/settings-sections";

describe("settings sections", () => {
  it("maps old tab links to the new sections", () => {
    expect(sectionFor("connections")).toBe("canvas");
    expect(sectionFor("app")).toBe("appearance");
    expect(sectionFor("rewards")).toBe("rewards");
    expect(sectionFor("workspaces")).toBe("workspaces");
    expect(sectionFor("help")).toBe("help");
    expect(sectionFor("family")).toBe("account");
    expect(sectionFor("nonsense")).toBeNull();
    expect(sectionFor(null)).toBeNull();
  });

  it("every search entry points at a real section", () => {
    const ids = new Set(SECTIONS.map((s) => s.id));
    for (const e of SETTING_ENTRIES) expect(ids.has(e.section)).toBe(true);
  });

  it("finds settings by name, then by keyword", () => {
    expect(searchSettings("time")[0].label).toBe("Time zone");
    expect(searchSettings("parent")[0].label).toBe("Family view");
    expect(searchSettings("token")[0].label).toBe("Canvas token");
    expect(searchSettings("dark mode")[0].section).toBe("appearance");
    expect(searchSettings("")).toEqual([]);
    expect(searchSettings("zzzz")).toEqual([]);
  });

  it("needs every word to match", () => {
    const r = searchSettings("weekly email");
    expect(r.map((e) => e.label)).toContain("Weekly recap");
    expect(r.map((e) => e.label)).toContain("Family view");
    expect(r.every((e) => /weekly/i.test(e.label + e.keywords))).toBe(true);
  });
});
