import { describe, expect, it } from "vitest";
import { IcsFeedError, normalizeIcsUrl, parseIcsEvents } from "@/lib/ics-calendar";

const NOW = new Date("2026-11-04T12:00:00Z");
const cal = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Google Inc//Google Calendar 70.9054//EN", "X-WR-TIMEZONE:America/Los_Angeles",
  "BEGIN:VTIMEZONE", "TZID:America/Los_Angeles", "BEGIN:STANDARD", "TZOFFSETFROM:-0700", "TZOFFSETTO:-0800", "TZNAME:PST", "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0800", "TZOFFSETTO:-0700", "TZNAME:PDT", "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT", "END:VTIMEZONE",
  ...events, "END:VCALENDAR"].join("\r\n");
const ev = (uid: string, lines: string[]) => ["BEGIN:VEVENT", `UID:${uid}`, ...lines, "END:VEVENT"].join("\r\n");

describe("calendar feeds", () => {
  it("reads a Google-style feed: timed, all-day and repeating events", () => {
    const events = parseIcsEvents(cal(
      ev("a", ["DTSTART;TZID=America/Los_Angeles:20261105T153000", "DTEND;TZID=America/Los_Angeles:20261105T170000", "SUMMARY:Cross country practice"]),
      ev("b", ["DTSTART;VALUE=DATE:20261111", "DTEND;VALUE=DATE:20261112", "SUMMARY:Veterans Day"]),
      ev("c", ["DTSTART;TZID=America/Los_Angeles:20261102T080000", "DTEND;TZID=America/Los_Angeles:20261102T090000", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE;TZID=America/Los_Angeles:20261109T080000", "SUMMARY:Advisory"]),
    ), 120, 60, NOW);
    expect(events.find((e) => e.title === "Cross country practice")?.start).toBe("2026-11-05T23:30:00.000Z");
    expect(events.find((e) => e.title === "Veterans Day")?.allDay).toBe(true);
    expect(events.filter((e) => e.title === "Advisory")).toHaveLength(3);
  });
  it("keeps all-day dates and floating times right whatever the server's time zone", () => {
    const noZone = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR"].join("\r\n");
    const events = parseIcsEvents(noZone(
      ev("d", ["DTSTART;VALUE=DATE:20261201", "DTEND;VALUE=DATE:20261203", "SUMMARY:Winter concert days"]),
      ev("r", ["DTSTART;VALUE=DATE:20261102", "DTEND;VALUE=DATE:20261103", "RRULE:FREQ=WEEKLY;COUNT=2", "SUMMARY:Spirit day"]),
      ev("f", ["DTSTART:20261105T153000", "DTEND:20261105T170000", "SUMMARY:Floating practice"]),
    ), 120, 60, NOW);
    const concert = events.find((e) => e.title === "Winter concert days")!;
    expect([concert.start, concert.end]).toEqual(["2026-12-01", "2026-12-03"]);
    expect(events.filter((e) => e.title === "Spirit day").map((e) => e.start)).toEqual(["2026-11-02", "2026-11-09"]);
    // No zone anywhere: a wall-clock time the calendar reads in the student's zone.
    expect(events.find((e) => e.title === "Floating practice")?.start).toBe("2026-11-05T15:30:00");
  });
  it("reads floating times in the feed's own time zone when it names one", () => {
    const events = parseIcsEvents(cal(ev("f", ["DTSTART:20261105T153000", "DTEND:20261105T170000", "SUMMARY:Floating practice"])), 120, 60, NOW);
    expect(events[0].start).toBe("2026-11-05T23:30:00.000Z");
  });
  it("skips one broken event instead of failing the whole calendar", () => {
    const events = parseIcsEvents(cal(
      ev("bad", ["DTSTART;TZID=America/Los_Angeles:20261105T153000", "RRULE:FREQ=WEEKLY;UNTIL=garbage", "SUMMARY:Broken"]),
      ev("bad2", ["DTSTART:notadate", "SUMMARY:Also broken"]),
      ev("ok", ["DTSTART;TZID=America/Los_Angeles:20261106T100000", "DTEND;TZID=America/Los_Angeles:20261106T110000", "SUMMARY:Still here"]),
    ), 120, 60, NOW);
    expect(events.map((e) => e.title)).toContain("Still here");
  });
  it("keeps a repeating series and its edited day when another event is broken", () => {
    const events = parseIcsEvents(cal(
      ev("bad", ["DTSTART:notadate", "SUMMARY:Broken"]),
      ev("rep", ["DTSTART;TZID=America/Los_Angeles:20261102T080000", "DTEND;TZID=America/Los_Angeles:20261102T090000", "RRULE:FREQ=WEEKLY;COUNT=3", "SUMMARY:Advisory"]),
      ev("rep", ["RECURRENCE-ID;TZID=America/Los_Angeles:20261109T080000", "DTSTART;TZID=America/Los_Angeles:20261109T100000", "DTEND;TZID=America/Los_Angeles:20261109T110000", "SUMMARY:Advisory (moved)"]),
    ), 120, 60, NOW);
    const titles = events.map((e) => e.title);
    expect(titles.filter((t) => t.startsWith("Advisory"))).toHaveLength(3);
    expect(titles).toContain("Advisory (moved)");
  });
  it("drops cancelled events", () => {
    const events = parseIcsEvents(cal(ev("x", ["DTSTART:20261106T180000Z", "STATUS:CANCELLED", "SUMMARY:Called off"])), 120, 60, NOW);
    expect(events).toHaveLength(0);
  });
  it("explains a web page instead of a feed", () => {
    expect(() => parseIcsEvents("<!doctype html><html><body>Sign in</body></html>")).toThrow(IcsFeedError);
    expect(() => parseIcsEvents("<!doctype html><html>")).toThrow(/web page/);
  });
  it("normalizes the links students paste", () => {
    expect(normalizeIcsUrl(" webcal://p01-calendars.icloud.com/published/2/abc ")).toBe("https://p01-calendars.icloud.com/published/2/abc");
    expect(normalizeIcsUrl("https://outlook.office365.com/owa/calendar/x@y.org/abc/calendar.html")).toBe("https://outlook.office365.com/owa/calendar/x@y.org/abc/calendar.ics");
    const secret = "https://calendar.google.com/calendar/ical/student%40school.org/private-0123abcd/basic.ics";
    expect(normalizeIcsUrl(secret)).toBe(secret);
    expect(normalizeIcsUrl("https://calendar.google.com/calendar/embed?src=student%40school.org&ctz=America%2FLos_Angeles")).toBe("https://calendar.google.com/calendar/ical/student%40school.org/public/basic.ics");
  });
});
