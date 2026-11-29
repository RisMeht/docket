import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { classBrief, dayWord, groupUpcoming } from "@/lib/class-brief";

const zone = "America/Los_Angeles";
// Wednesday Dec 2 2026, 10 AM
const now = DateTime.fromISO("2026-12-02T10:00:00", { zone });
const at = (iso: string) => DateTime.fromISO(iso, { zone }).toISO()!;

describe("dayWord", () => {
  it("says today, tomorrow, a weekday, then a date", () => {
    expect(dayWord(DateTime.fromISO("2026-12-02T20:00", { zone }), now)).toBe("today");
    expect(dayWord(DateTime.fromISO("2026-12-03T08:00", { zone }), now)).toBe("tomorrow");
    expect(dayWord(DateTime.fromISO("2026-12-05T08:00", { zone }), now)).toBe("Saturday");
    expect(dayWord(DateTime.fromISO("2026-12-14T08:00", { zone }), now)).toBe("Dec 14");
  });
});

describe("classBrief", () => {
  it("leads with missing work, then the next two things", () => {
    const s = classBrief({
      missing: 2,
      upcoming: [
        { id: "a", title: "Quiz 3", dueAt: at("2026-12-03T09:15") },
        { id: "b", title: "Problem Set 5", dueAt: at("2026-12-05T23:59") },
      ],
      zone,
      now,
    });
    expect(s).toBe("2 things are missing, so start there. Quiz 3 is due tomorrow at 9:15 AM, then Problem Set 5 on Saturday.");
  });

  it("counts what's left after the first two", () => {
    const s = classBrief({
      missing: 0,
      upcoming: ["a", "b", "c", "d"].map((id, i) => ({ id, title: id.toUpperCase(), dueAt: at(`2026-12-0${3 + i}T12:00`) })),
      zone,
      now,
    });
    expect(s).toContain("2 more in the next two weeks.");
    expect(s).not.toContain("missing");
  });

  it("is calm when nothing is due", () => {
    expect(classBrief({ missing: 0, upcoming: [], zone, now })).toBe("You're all caught up in this class.");
    expect(classBrief({ missing: 0, upcoming: [{ id: "x", title: "Essay", dueAt: at("2027-01-20T12:00") }], zone, now })).toBe("Nothing due in the next two weeks.");
  });

  it("mentions class only when it's today or tomorrow", () => {
    const meeting = { start: DateTime.fromISO("2026-12-02T13:00", { zone }), end: null, location: "Room 4", now: false };
    expect(classBrief({ missing: 0, upcoming: [], meeting, zone, now })).toContain("Class meets today at 1 PM in Room 4.");
    const far = { ...meeting, start: DateTime.fromISO("2026-12-07T13:00", { zone }) };
    expect(classBrief({ missing: 0, upcoming: [], meeting: far, zone, now })).not.toContain("Class meets");
  });

  it("never uses em dashes", () => {
    const s = classBrief({ missing: 1, upcoming: [{ id: "a", title: "Lab", dueAt: at("2026-12-02T15:30") }], zone, now });
    expect(s).not.toMatch(/\u2014/);
    expect(s).toContain("One thing is missing");
    expect(s).toContain("Lab is due today at 3:30 PM.");
  });
});

describe("groupUpcoming", () => {
  it("splits by this week, next week, later and no date", () => {
    const items = [
      { id: 1, dueAt: at("2026-12-04T12:00") },
      { id: 2, dueAt: at("2026-12-08T12:00") },
      { id: 3, dueAt: at("2026-12-20T12:00") },
      { id: 4, dueAt: null },
      { id: 5, dueAt: at("2026-12-06T23:00") },
    ];
    const g = groupUpcoming(items, zone, now);
    expect(g.map((x) => [x.key, x.items.map((i) => i.id)])).toEqual([
      ["week", [1, 5]],
      ["next", [2]],
      ["later", [3]],
      ["undated", [4]],
    ]);
  });
  it("drops empty groups", () => {
    expect(groupUpcoming([{ dueAt: null }], zone, now).map((g) => g.key)).toEqual(["undated"]);
  });
});
