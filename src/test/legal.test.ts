import { describe, expect, it } from "vitest";
import { TERMS_VERSION, isReturning, legalDate, legalFromJson, needsTermsAcceptance, withAcceptance } from "@/lib/legal";

describe("terms acceptance", () => {
  it("asks accounts with no record, a broken record or an older version", () => {
    expect(needsTermsAcceptance(null)).toBe(true);
    expect(needsTermsAcceptance("not json")).toBe(true);
    expect(needsTermsAcceptance(JSON.stringify({ legal: { v: "2020-01-01", at: "2020-01-01T00:00:00Z" } }))).toBe(true);
  });

  it("records the current version and keeps the other settings", () => {
    const raw = withAcceptance(JSON.stringify({ look: { theme: "x" } }), "prompt", new Date("2026-12-06T10:00:00Z"));
    const json = JSON.parse(raw);
    expect(json.look).toEqual({ theme: "x" });
    expect(needsTermsAcceptance(raw)).toBe(false);
    expect(legalFromJson(raw)).toMatchObject({ v: TERMS_VERSION, at: "2026-12-06T10:00:00.000Z", via: "prompt" });
  });

  it("keeps a short history across versions", () => {
    let raw = JSON.stringify({ legal: { v: "old", at: "2026-01-01T00:00:00Z", via: "signup", history: [{ v: "old", at: "2026-01-01T00:00:00Z" }] } });
    raw = withAcceptance(raw, "prompt");
    expect(legalFromJson(raw)?.history.map((h) => h.v)).toEqual(["old", TERMS_VERSION]);
    for (let i = 0; i < 15; i++) raw = withAcceptance(raw, "prompt");
    expect(legalFromJson(raw)?.history.length).toBe(10);
  });

  it("greets new accounts and tells older ones the terms changed", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(isReturning(new Date(now - 60_000), now)).toBe(false);
    expect(isReturning(new Date(now - 86_400_000), now)).toBe(true);
  });

  it("writes versions as dates", () => {
    expect(legalDate("2026-12-06")).toBe("December 6, 2026");
    expect(legalDate("nonsense")).toBe("nonsense");
  });
});
