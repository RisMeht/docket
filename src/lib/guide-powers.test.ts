import { describe, expect, it } from "vitest";
import { isoWeek, shoutProblem } from "./guide";

describe("guide powers", () => {
  it("allows friendly shouts and blocks links, handles and slurs", () => {
    expect(shoutProblem("Let's all finish strong this week!")).toBeNull();
    expect(shoutProblem("check www.example.com")).toBe("No links");
    expect(shoutProblem("dm me @someone")).toMatch(/handles/);
    expect(shoutProblem("call 4155551234")).toMatch(/numbers/);
    expect(shoutProblem("this is sh*t")).toBeNull();
    expect(shoutProblem("this is shit")).toBe("Keep it friendly");
    expect(shoutProblem("x".repeat(200))).toMatch(/under/);
  });
  it("uses Monday as the start of the week", () => {
    expect(isoWeek(new Date("2026-10-21T12:00:00Z"))).toBe("2026-10-19");
    expect(isoWeek(new Date("2026-10-19T00:00:00Z"))).toBe("2026-10-19");
    expect(isoWeek(new Date("2026-10-25T23:00:00Z"))).toBe("2026-10-19");
  });
});
