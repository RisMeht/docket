import { describe, expect, it } from "vitest";
import { guideSinceFromJson } from "./guide";

describe("guideSinceFromJson", () => {
  it("reads the date a student became a Guide", () => {
    expect(guideSinceFromJson(JSON.stringify({ canvasReadOnly: true, guide: { since: "2026-10-20T00:00:00.000Z" } }))).toBe("2026-10-20T00:00:00.000Z");
  });
  it("is null for everyone else", () => {
    expect(guideSinceFromJson(null)).toBeNull();
    expect(guideSinceFromJson("nope")).toBeNull();
    expect(guideSinceFromJson(JSON.stringify({ guide: {} }))).toBeNull();
  });
});
