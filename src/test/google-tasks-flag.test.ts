import { describe, expect, it } from "vitest";
import { googleTasksFlagAllows } from "@/lib/google-tasks-flag";
import { ADMIN_EMAIL } from "@/lib/admin";

describe("google-tasks flag (off until Google verifies the app)", () => {
  it("is off for a student with no flag row", () => {
    expect(googleTasksFlagAllows(null, ["student@school.org"])).toBe(false);
  });
  it("is on for the owner's account", () => {
    expect(googleTasksFlagAllows(null, [ADMIN_EMAIL.toUpperCase()])).toBe(true);
  });
  it("lets listed emails in, and everyone once switched on", () => {
    expect(googleTasksFlagAllows(JSON.stringify({ everyone: false, emails: ["friend@school.org"] }), ["Friend@school.org"])).toBe(true);
    expect(googleTasksFlagAllows(JSON.stringify({ everyone: true, emails: [] }), ["student@school.org"])).toBe(true);
  });
});
