import { describe, expect, it } from "vitest";
import * as Icons from "@/components/icons";
import { DUOTONE } from "@/components/icons-duotone";

/* Every icon made by icon() can be drawn two-tone: its name must be in the
   lazily loaded DUOTONE map (Circle is hand-drawn and has no variant). */
describe("duotone icons", () => {
  it("has a two-tone variant for every icon", () => {
    const names = Object.entries(Icons).filter(([n, v]) => n !== "Circle" && typeof v === "object" && v && "displayName" in v).map(([n]) => n);
    expect(names.length).toBeGreaterThan(100);
    for (const n of names) expect(DUOTONE[n as keyof typeof DUOTONE], n).toBeTruthy();
  });
});
