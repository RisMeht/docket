import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { nextOccurrence, parseSubtasks } from "@/lib/task-repeat";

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
    expect(parseSubtasks('[{"id":"a","title":"Outline","done":true}]')).toEqual([{ id: "a", title: "Outline", done: true }]);
    expect(parseSubtasks("not json")).toEqual([]);
    expect(parseSubtasks(null)).toEqual([]);
  });
});
