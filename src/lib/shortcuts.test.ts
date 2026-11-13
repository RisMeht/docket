import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { GO_TO, SHORTCUT_GROUPS } from "./shortcuts";

describe("keyboard shortcuts", () => {
  it("gives every Go to page its own letter", () => {
    const keys = GO_TO.map((g) => g.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("only jumps to pages that exist", () => {
    for (const { href } of GO_TO) {
      const path = href.split("?")[0].slice(1);
      expect(existsSync(join(process.cwd(), "src/app/(app)", path, "page.tsx")), href).toBe(true);
    }
  });

  it("lists every Go to shortcut in the shortcuts window", () => {
    const listed = SHORTCUT_GROUPS.find((g) => g.title === "Go to")!.items.map((i) => i.keys[1].toLowerCase());
    expect(listed).toEqual(GO_TO.map((g) => g.key));
  });
});
