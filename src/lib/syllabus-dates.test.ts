import { describe, expect, it } from "vitest";
import { extractSyllabusDates } from "./syllabus-dates";

describe("extractSyllabusDates", () => {
  const now = new Date(2026, 8, 1); // Sep 1 2026
  it("finds dated lines with their labels, soonest first", () => {
    const html = "<p>Oct 20: Midterm essay due</p><p>Welcome to class</p><li>Sep 15 - Quiz 1</li>";
    const got = extractSyllabusDates(html, now);
    expect(got.map((d) => d.label)).toEqual(["Quiz 1", "Midterm essay due"]);
    expect(got[0].at.getMonth()).toBe(8);
    expect(got[0].at.getDate()).toBe(15);
  });
  it("skips past dates and vague times", () => {
    const got = extractSyllabusDates("<p>August 3: Orientation</p><p>Every Tuesday we meet</p>", now);
    expect(got).toEqual([]);
  });
});
