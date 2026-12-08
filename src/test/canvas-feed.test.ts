import { describe, expect, it } from "vitest";
import { classifyPaste, pasteHint } from "@/lib/canvas/feed-link";
import { idsFromEvent, keepForImport, parseCanvasFeed, splitSummary } from "@/lib/canvas/ical-feed";
import { schoolFromEmail, schoolSearchFor } from "@/lib/school-detect";

const FEED = "https://nuevaschool.instructure.com/feeds/calendars/user_Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56Qr78St90.ics";

describe("school detection from email", () => {
  it("reads the school out of a school domain", () => {
    expect(schoolFromEmail("maya@nuevaschool.org")).toBe("nuevaschool");
    expect(schoolFromEmail("maya@students.nuevaschool.org")).toBe("nuevaschool");
    expect(schoolFromEmail("joe@g.ucla.edu")).toBe("ucla");
    expect(schoolFromEmail("a.b@stu.pusd.k12.ca.us")).toBe("pusd");
    expect(schoolFromEmail("x@mail.harvard.edu")).toBe("harvard");
  });
  it("says nothing for personal email or junk", () => {
    expect(schoolFromEmail("maya@gmail.com")).toBeNull();
    expect(schoolFromEmail("maya@icloud.com")).toBeNull();
    expect(schoolFromEmail("maya@proton.me")).toBeNull();
    expect(schoolFromEmail("maya@docket.local")).toBeNull();
    expect(schoolFromEmail("")).toBeNull();
    expect(schoolFromEmail(null)).toBeNull();
    expect(schoolFromEmail("nope")).toBeNull();
    expect(schoolFromEmail("a@ab.edu")).toBeNull();
  });
  it("prefers a school picked on the landing page", () => {
    expect(schoolSearchFor("Stanford", "maya@nuevaschool.org")).toBe("Stanford");
    expect(schoolSearchFor(" ", "maya@nuevaschool.org")).toBe("nuevaschool");
    expect(schoolSearchFor(null, "maya@gmail.com")).toBeNull();
  });
});

describe("the Connect paste box", () => {
  it("accepts the calendar feed in every form it gets copied", () => {
    expect(classifyPaste(FEED)).toEqual({ kind: "feed", url: FEED, host: "nuevaschool.instructure.com" });
    expect(classifyPaste(`  ${FEED}  `).kind).toBe("feed");
    expect(classifyPaste(FEED.replace("https://", "webcal://"))).toMatchObject({ kind: "feed", url: FEED });
    expect(classifyPaste(FEED.replace("https://", ""))).toMatchObject({ kind: "feed", url: FEED });
    expect(classifyPaste(`<${FEED}>`).kind).toBe("feed");
    expect(classifyPaste("https://canvas.school.edu/feeds/calendars/user_abcDEF123.ics")).toMatchObject({ kind: "feed", host: "canvas.school.edu" });
  });
  it("spots a token", () => {
    const token = `1234~${"a".repeat(64)}`;
    expect(classifyPaste(token)).toEqual({ kind: "token", token });
    expect(classifyPaste("1234~abcdef").kind).toBe("short-token");
  });
  it("explains everything else", () => {
    expect(classifyPaste("").kind).toBe("empty");
    expect(classifyPaste("https://nuevaschool.instructure.com/feeds/calendars/course_abc123.ics").kind).toBe("course-feed");
    expect(classifyPaste("https://nuevaschool.instructure.com/feeds/calendars/user_Ab12").kind).toBe("partial");
    expect(classifyPaste("https://nuevaschool.instructure.com/courses/12/assignments/9")).toEqual({ kind: "canvas-page", host: "nuevaschool.instructure.com" });
    expect(classifyPaste("https://accounts.google.com/o/oauth2/auth?x=1").kind).toBe("sign-in");
    expect(classifyPaste("hello there").kind).toBe("unknown");
    expect(classifyPaste("http://localhost:3000/feeds/calendars/user_abc.ics").kind).toBe("unknown");
    for (const k of ["course-feed", "partial", "canvas-page", "sign-in", "short-token", "unknown"] as const) {
      expect(pasteHint({ kind: k, host: "x.instructure.com" } as never)).toMatch(/\w/);
    }
    expect(pasteHint({ kind: "feed", url: FEED, host: "x" })).toBeNull();
  });
});

const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Instructure//Canvas//EN",
  "X-WR-CALNAME:Maya Calendar (Canvas)",
  "BEGIN:VEVENT",
  "DTSTAMP:20261208T050000Z",
  "DTSTART:20261210T170000Z",
  "DTEND:20261210T170000Z",
  "SUMMARY:Lab write-up [CHEM 2]",
  "UID:event-assignment-501",
  "URL;VALUE=URI:https://nuevaschool.instructure.com/calendar?include_contexts=course_77&month=12&year=2026#assignment_501",
  "DESCRIPTION:Write up the titration lab.",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTAMP:20261208T050000Z",
  "DTSTART;VALUE=DATE:20261211",
  "DTEND;VALUE=DATE:20261211",
  "SUMMARY:Read chapter 6 [AP Bio]",
  "UID:event-assignment-602",
  "URL;VALUE=URI:https://nuevaschool.instructure.com/courses/88/assignments/602",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTAMP:20261208T050000Z",
  "DTSTART:20261212T170000Z",
  "SUMMARY:Lab write-up [CHEM 2]",
  "UID:event-assignment-override-9",
  "URL;VALUE=URI:https://nuevaschool.instructure.com/calendar?include_contexts=course_77#assignment_501",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTAMP:20261208T050000Z",
  "DTSTART:20261215T160000Z",
  "DTEND:20261215T170000Z",
  "SUMMARY:Field trip [AP Bio]",
  "UID:event-calendar-event-33",
  "URL;VALUE=URI:https://nuevaschool.instructure.com/calendar?include_contexts=course_88#calendar_event_33",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTAMP:20261208T050000Z",
  "DTSTART:20261216T160000Z",
  "SUMMARY:Dentist",
  "UID:event-calendar-event-34",
  "URL;VALUE=URI:https://nuevaschool.instructure.com/calendar?include_contexts=user_5#calendar_event_34",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("reading a Canvas calendar feed", () => {
  it("splits titles and finds Canvas ids", () => {
    expect(splitSummary("Lab write-up [CHEM 2]")).toEqual(["Lab write-up", "CHEM 2"]);
    expect(splitSummary("No class")).toEqual(["No class", null]);
    expect(idsFromEvent("event-assignment-5", "https://x/courses/9/assignments/5")).toEqual({ courseId: 9, assignmentId: 5, eventId: null });
    expect(idsFromEvent("event-calendar-event-3", "https://x/calendar?include_contexts=course_4")).toEqual({ courseId: 4, assignmentId: null, eventId: 3 });
  });

  it("turns the feed into classes, assignments and class events", () => {
    const feed = parseCanvasFeed(ICS, { host: "nuevaschool.instructure.com", timezone: "America/Los_Angeles" });
    expect(feed.courses.map((c) => [c.id, c.name]).sort()).toEqual([[77, "CHEM 2"], [88, "AP Bio"]]);
    const chem = feed.assignmentsByCourse.get(77)!;
    expect(chem).toHaveLength(1);
    // The override's date (the one for this student) wins.
    expect(chem[0]).toMatchObject({ id: 501, name: "Lab write-up", due_at: "2026-12-12T17:00:00.000Z", html_url: "https://nuevaschool.instructure.com/courses/77/assignments/501", submission_types: [] });
    const bio = feed.assignmentsByCourse.get(88)!;
    // A plain date means 11:59pm in the student's time zone.
    expect(bio[0]).toMatchObject({ id: 602, name: "Read chapter 6", due_at: "2026-12-12T07:59:00.000Z" });
    expect(feed.events).toHaveLength(1);
    expect(feed.events[0]).toMatchObject({ id: 33, title: "Field trip", context_code: "course_88", context_name: "AP Bio" });
  });

  it("refuses something that isn't a calendar", () => {
    expect(() => parseCanvasFeed("<html>sign in</html>", { host: "x", timezone: "UTC" })).toThrow();
  });

  it("skips old work on the first import but keeps what Docket already has", () => {
    const since = new Date("2026-12-08T08:00:00Z");
    const a = (id: number, due: string | null) => ({ id, due_at: due }) as never;
    expect(keepForImport(a(1, "2026-12-09T00:00:00Z"), { since, known: new Set() })).toBe(true);
    expect(keepForImport(a(2, "2026-12-01T00:00:00Z"), { since, known: new Set() })).toBe(false);
    expect(keepForImport(a(2, "2026-12-01T00:00:00Z"), { since, known: new Set(["2"]) })).toBe(true);
    expect(keepForImport(a(3, null), { since, known: new Set() })).toBe(true);
  });
});
