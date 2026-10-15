import { describe, expect, it } from "vitest";
import { normalizeIcsUrl } from "./ics-calendar";

const ICS = "https://calendar.google.com/calendar/ical/c_classroomf33d4b79%40group.calendar.google.com/public/basic.ics";

describe("normalizeIcsUrl", () => {
  it("turns a Google public/embed link into its iCal feed", () => {
    expect(normalizeIcsUrl("https://calendar.google.com/calendar/embed?src=c_classroomf33d4b79%40group.calendar.google.com&ctz=America%2FLos_Angeles")).toBe(ICS);
  });
  it("accepts the embed code and a bare calendar ID", () => {
    expect(normalizeIcsUrl('<iframe src="https://calendar.google.com/calendar/embed?src=c_classroomf33d4b79%40group.calendar.google.com" style="border:0"></iframe>')).toBe(ICS);
    expect(normalizeIcsUrl("c_classroomf33d4b79@group.calendar.google.com")).toBe(ICS);
  });
  it("leaves ICS and webcal links alone", () => {
    expect(normalizeIcsUrl(ICS)).toBe(ICS);
    expect(normalizeIcsUrl("webcal://example.com/a.ics")).toBe("https://example.com/a.ics");
  });
});
