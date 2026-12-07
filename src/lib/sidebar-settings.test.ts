import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { DEFAULT_SIDEBAR, SIDEBAR_PAGES, SIDEBAR_INIT_SCRIPT, moveSidebarItem, orderSidebarClasses, parseSidebar } from "./sidebar-settings";

describe("sidebar preferences", () => {
  it("recovers from corrupt storage without losing navigation", () => {
    for (const value of [null, "bad", "null", "[]", "42", '"oops"']) expect(parseSidebar(value)).toEqual(DEFAULT_SIDEBAR);
  });
  it("accepts only real destinations, removes duplicates, and keeps a way home", () => {
    expect(parseSidebar(JSON.stringify({ v: 2, shortcuts: ["notes", "https://untrusted.test", "notes", "/settings", "constructor", null, 4] })).shortcuts).toEqual(["today", "notes"]);
    expect(parseSidebar('{"v":2,"shortcuts":[]}').shortcuts).toEqual(["today"]);
    expect(parseSidebar('{"shortcuts":["grades","today","inbox"]}').shortcuts).toEqual(["grades", "today", "inbox"]);
  });
  it("puts Grades back once in layouts saved before it was a default", () => {
    expect(parseSidebar('{"shortcuts":["today","calendar","inbox","rewards"]}').shortcuts).toEqual(["today", "calendar", "inbox", "grades", "rewards"]);
    expect(parseSidebar('{"shortcuts":["today","notes"]}').shortcuts).toEqual(["today", "notes", "grades"]);
    expect(parseSidebar('{"v":2,"shortcuts":["today","calendar"]}').shortcuts).toEqual(["today", "calendar"]);
  });
  it("preserves a deliberate page and class order through save and reload", () => {
    const settings = { shortcuts: SIDEBAR_PAGES.map(page => page.id).reverse(), classOrder: ["class-c", "class-a"], classesFirst: true, classesOpen: false, width: 314, collapsed: true, v: 2 as const };
    expect(parseSidebar(JSON.stringify(settings))).toEqual(settings);
  });
  it("remembers a hidden sidebar only when it was saved as true", () => {
    expect(parseSidebar('{"collapsed":true}').collapsed).toBe(true);
    for (const collapsed of ["true", 1, null]) expect(parseSidebar(JSON.stringify({ collapsed })).collapsed).toBe(false);
    expect(DEFAULT_SIDEBAR.collapsed).toBe(false);
  });

  it("rejects malformed fields and bounds sidebar width", () => {
    expect(parseSidebar('{"width":9999,"classOrder":["a","a",null,{},""],"classesFirst":"yes","classesOpen":"no"}')).toMatchObject({ width: 340, classOrder: ["a"], classesFirst: false, classesOpen: true });
    expect(parseSidebar('{"width":-90}').width).toBe(236);
    for (const width of ["320", null, {}, []]) expect(parseSidebar(JSON.stringify({ width })).width).toBe(268);
  });
  it("does not mutate the defaults or input lists when moving an item", () => {
    const source = [...DEFAULT_SIDEBAR.shortcuts];
    expect(moveSidebarItem(source, 4, 0)).toEqual(["rewards", "today", "calendar", "inbox", "grades"]);
    expect(source).toEqual(DEFAULT_SIDEBAR.shortcuts);
    expect(moveSidebarItem(source, -1, 0)).toBe(source);
    expect(moveSidebarItem(source, 0, source.length)).toBe(source);
  });
  it("keeps new classes and ignores stale saved class IDs", () => {
    const classes = [{ id: "new" }, { id: "b" }, { id: "a" }, { id: "another-new" }];
    expect(orderSidebarClasses(classes, ["deleted", "a", "b"]).map(course => course.id)).toEqual(["a", "b", "new", "another-new"]);
    expect(classes.map(course => course.id)).toEqual(["new", "b", "a", "another-new"]);
    expect(orderSidebarClasses([], ["deleted"])).toEqual([]);
  });
  it("restores the same safe width before paint as after hydration", () => {
    for (const raw of ['{"width":314}', '{"width":99999}', '{"width":-9}', '{"width":"url(bad)"}', "bad", "null"]) {
      const properties: Record<string, string> = {};
      runInNewContext(SIDEBAR_INIT_SCRIPT, { localStorage: { getItem: () => raw }, document: { documentElement: { style: { setProperty: (key: string, value: string) => { properties[key] = value; } } } } });
      expect(properties["--sidebar-width"] ?? "268px").toBe(`${parseSidebar(raw).width}px`);
    }
  });
});
