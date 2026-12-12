import { describe, expect, it } from "vitest";
import { isStaleBuildError } from "@/lib/stale-build";

describe("stale build errors", () => {
  it("spots code that failed to load after a deploy", () => {
    expect(isStaleBuildError(Object.assign(new Error("x"), { name: "ChunkLoadError" }))).toBe(true);
    expect(isStaleBuildError(new Error("Failed to load chunk /_next/static/immutable/chunks/139yo0qis60fb.js from module 4521"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://docketplanner.me/_next/static/chunks/a.js"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleBuildError(new Error("Loading CSS chunk 12 failed"))).toBe(true);
  });
  it("leaves real bugs and server errors alone", () => {
    expect(isStaleBuildError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isStaleBuildError(new Error("An error occurred in the Server Components render."))).toBe(false);
    expect(isStaleBuildError(null)).toBe(false);
  });
});
