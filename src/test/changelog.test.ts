import { describe, expect, it } from "vitest";
import { RELEASES, VERSION } from "@/lib/changelog";

describe("changelog", () => {
  it("lists the current version first", () => {
    expect(RELEASES[0].version).toBe(VERSION);
  });
  it("is newest first with unique versions", () => {
    const dates = RELEASES.map((r) => r.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(new Set(RELEASES.map((r) => r.version)).size).toBe(RELEASES.length);
    for (const r of RELEASES) expect(r.items.length).toBeGreaterThan(0);
  });
});
