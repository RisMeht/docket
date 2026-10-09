import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { nextOccurrence, parseSubtasks, shiftedReminder } from "@/lib/task-repeat";

const tz = "America/Los_Angeles";
const at = (iso: string) => DateTime.fromISO(iso, { zone: tz }).toJSDate();
const fmt = (d: Date) => DateTime.fromJSDate(d).setZone(tz).toFormat("ccc yyyy-MM-dd HH:mm");
const now = at("2026-10-07T09:00");

describe("nextOccurrence", () => {
  it("daily", () => expect(fmt(nextOccurrence(at("2026-10-07T17:00"), "daily", tz, now))).toBe("Thu 2026-10-08 17:00"));
  it("weekdays skips the weekend", () => expect(fmt(nextOccurrence(at("2026-10-09T08:00"), "weekdays", tz, now))).toBe("Mon 2026-10-12 08:00"));
  it("weekly and biweekly", () => {
    expect(fmt(nextOccurrence(at("2026-10-07T17:00"), "weekly", tz, now))).toBe("Wed 2026-10-14 17:00");
    expect(fmt(nextOccurrence(at("2026-10-07T17:00"), "biweekly", tz, now))).toBe("Wed 2026-10-21 17:00");
  });
  it("monthly", () => expect(fmt(nextOccurrence(at("2026-10-07T17:00"), "monthly", tz, now))).toBe("Sat 2026-11-07 17:00"));
  it("keeps local time across DST", () => expect(fmt(nextOccurrence(at("2026-10-31T08:00"), "daily", tz, at("2026-10-31T09:00")))).toBe("Sun 2026-11-01 08:00"));
  it("an overdue task rolls forward past now", () => expect(fmt(nextOccurrence(at("2026-09-30T17:00"), "daily", tz, now))).toBe("Wed 2026-10-07 17:00"));
});

describe("parseSubtasks", () => {
  it("parses and tolerates junk", () => {
    expect(parseSubtasks('[{"id":"a","title":"Outline","done":true}]')).toEqual([{ id: "a", title: "Outline", done: true, minutes: null }]);
    expect(parseSubtasks('[{"id":"b","title":"Draft","done":false,"minutes":30}]')).toEqual([{ id: "b", title: "Draft", done: false, minutes: 30 }]);
    expect(parseSubtasks("not json")).toEqual([]);
    expect(parseSubtasks(null)).toEqual([]);
  });
});

describe("shiftedReminder", () => {
  const d = (s: string) => new Date(s);
  it("keeps a reminder's distance before the due date", () => {
    expect(shiftedReminder(d("2026-10-10T17:00:00Z"), d("2026-10-12T17:00:00Z"), d("2026-10-09T17:00:00Z"))?.toISOString()).toBe("2026-10-11T17:00:00.000Z");
  });
  it("leaves reminders after the due date, or with no dates, alone", () => {
    expect(shiftedReminder(d("2026-10-10T17:00:00Z"), d("2026-10-12T17:00:00Z"), d("2026-10-11T08:00:00Z"))).toBeUndefined();
    expect(shiftedReminder(null, d("2026-10-12T17:00:00Z"), d("2026-10-09T17:00:00Z"))).toBeUndefined();
    expect(shiftedReminder(d("2026-10-10T17:00:00Z"), null, d("2026-10-09T17:00:00Z"))).toBeUndefined();
  });
});
