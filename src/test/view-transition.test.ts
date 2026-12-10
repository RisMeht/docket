import { describe, expect, it } from "vitest";
import { navKind } from "@/lib/view-transition";

describe("page change direction", () => {
  it("tabs slide toward the tab you picked", () => {
    expect(navKind("/today", "/inbox")).toEqual({ kind: "tab", dir: 1 });
    expect(navKind("/more", "/calendar")).toEqual({ kind: "tab", dir: -1 });
  });
  it("drilling in pushes, going up pops", () => {
    expect(navKind("/courses", "/courses/abc")).toEqual({ kind: "push", dir: 1 });
    expect(navKind("/more", "/settings/notifications")).toEqual({ kind: "push", dir: 1 });
    expect(navKind("/courses/abc", "/courses")).toEqual({ kind: "pop", dir: -1 });
    expect(navKind("/courses/abc/grades", "/today")).toEqual({ kind: "pop", dir: -1 });
  });
  it("same-depth pages that aren't tabs crossfade", () => {
    expect(navKind("/grades", "/projects")).toEqual({ kind: "tab", dir: 1 });
  });
});
