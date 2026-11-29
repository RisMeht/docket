import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { allDayDate, allDayDays, allDayEnd, clockHours, instant, sameClock } from "@/lib/calendar-dates";

describe("calendar dates", () => {
  it("keeps plain all-day dates as they are", () => {
    expect(allDayDate("2026-12-01", "Asia/Tokyo")).toBe("2026-12-01");
  });

  it("reads Canvas and Docket all-day midnights in the student's zone", () => {
    // Midnight Dec 1 in Tokyo is Nov 30 in UTC: cutting the text gave Nov 30.
    expect(allDayDate("2026-11-30T15:00:00.000Z", "Asia/Tokyo")).toBe("2026-12-01");
    expect(allDayDate("2026-12-01T08:00:00.000Z", "America/Los_Angeles")).toBe("2026-12-01");
  });

  it("reads old linked-calendar all-day dates (UTC midnight) by their date", () => {
    expect(allDayDate("2026-12-01T00:00:00.000Z", "America/Los_Angeles")).toBe("2026-12-01");
  });

  it("lists the days an all-day event covers, end exclusive", () => {
    expect(allDayDays("2026-12-01", "2026-12-03")).toEqual(["2026-12-01", "2026-12-02"]);
    expect(allDayDays("2026-12-01", null)).toEqual(["2026-12-01"]);
    expect(allDayDays("2026-12-01", "2026-12-01")).toEqual(["2026-12-01"]);
  });

  it("finds the exclusive end of an all-day event", () => {
    const zone = "America/Los_Angeles";
    expect(allDayEnd("2026-12-03", zone)).toBe("2026-12-03");
    expect(allDayEnd("2026-12-03T08:00:00.000Z", zone)).toBe("2026-12-03");
    // Ends at 11:59 PM on the 2nd: still covers the 2nd.
    expect(allDayEnd("2026-12-03T07:59:00.000Z", zone)).toBe("2026-12-03");
  });

  it("reads floating times in the student's zone", () => {
    const t = instant("2026-11-05T15:30:00", "America/Los_Angeles");
    expect(t.toUTC().toISO()).toBe("2026-11-05T23:30:00.000Z");
    expect(instant("2026-11-05T23:30:00.000Z", "America/Los_Angeles").hour).toBe(15);
  });

  it("uses clock hours, so the day the clocks change still lines up", () => {
    const zone = "America/Los_Angeles";
    const day = DateTime.fromISO("2026-11-01", { zone });
    expect(clockHours(DateTime.fromISO("2026-11-01T15:00", { zone }), day)).toBe(15);
    expect(clockHours(DateTime.fromISO("2026-11-02T01:00", { zone }), day)).toBe(24);
    expect(clockHours(DateTime.fromISO("2026-10-31T23:00", { zone }), day)).toBe(0);
  });

  it("treats zone names with the same clock as the same", () => {
    expect(sameClock("US/Pacific", "America/Los_Angeles")).toBe(true);
    expect(sameClock("America/New_York", "America/Los_Angeles")).toBe(false);
  });
});
