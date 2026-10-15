import { describe, expect, it } from "vitest";
import { buildIcs } from "./ical";

describe("buildIcs", () => {
  const now = new Date("2026-03-01T12:00:00Z");
  it("writes a valid calendar with escaped text", () => {
    const out = buildIcs("Docket", [{ uid: "a@docket", summary: "Essay, draft; due", start: new Date("2026-03-05T23:59:00Z") }], now);
    expect(out.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(out).toContain("SUMMARY:Essay\\, draft\; due");
    expect(out).toContain("DTSTART:20260305T235900Z");
    expect(out).toContain("DTEND:20260306T002900Z");
    expect(out.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });
  it("writes all-day events and folds long lines", () => {
    const out = buildIcs("D", [{ uid: "b", summary: "x".repeat(200), start: new Date("2026-03-05T00:00:00Z"), allDay: true }], now);
    expect(out).toContain("DTSTART;VALUE=DATE:20260305");
    expect(out).toContain("DTEND;VALUE=DATE:20260306");
    for (const line of out.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
});
