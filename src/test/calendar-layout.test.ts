import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { blockBox, hourHeight, hourWindow, isAssignmentCopy, matchKey, monthCapacity, packColumns, splitByDay, titleLines } from "@/lib/calendar-layout";

describe("packColumns", () => {
  it("gives a lone event the full width", () => {
    expect(packColumns([{ start: 9, end: 10 }])).toMatchObject([{ index: 0, col: 0, span: 1, cols: 1, later: false }]);
  });

  it("puts overlapping events side by side", () => {
    const out = packColumns([
      { start: 9, end: 11 },
      { start: 10, end: 12 },
    ]);
    expect(out.map((p) => [p.col, p.cols])).toEqual([
      [0, 2],
      [1, 2],
    ]);
  });

  it("keeps events that only touch in one column", () => {
    const out = packColumns([
      { start: 9, end: 10 },
      { start: 10, end: 11 },
    ]);
    expect(out.every((p) => p.cols === 1 && p.col === 0)).toBe(true);
  });

  it("stretches an event over columns that are free for its time", () => {
    // A long event, a short clash beside it, then a later event that only
    // overlaps the long one: the clash takes column 1, the later event also
    // column 1, and nothing needs a third column.
    const out = packColumns([
      { start: 8, end: 12 },
      { start: 8, end: 9 },
      { start: 8, end: 8.5 },
      { start: 10, end: 11 },
    ]);
    const later = out[3];
    expect(later.cols).toBe(3);
    expect(later.col).toBe(1);
    expect(later.span).toBe(2);
  });

  it("insets an event that starts later on top of the one it overlaps", () => {
    const [practice, office] = packColumns([
      { start: 15.5, end: 17.5 },
      { start: 15.75, end: 16.25 },
    ]);
    expect(practice.later).toBe(false);
    expect(office.later).toBe(true);
    expect(blockBox(office, true)).toEqual({ left: 0.2, width: 0.8 });
    // The practice underneath keeps the whole column.
    expect(blockBox(practice, true)).toEqual({ left: 0, width: 1 });
    // A wide column (Day view) keeps them side by side.
    expect(blockBox(office, false)).toEqual({ left: 0.5, width: 0.5 });
  });

  it("shares the width between events that start together", () => {
    const [a, b] = packColumns([
      { start: 9, end: 10 },
      { start: 9.1, end: 10 },
    ]);
    expect(b.later).toBe(false);
    expect(blockBox(b, true)).toEqual({ left: 0.5, width: 0.5 });
    expect(a.later).toBe(false);
  });

  it("returns places in the order items were given", () => {
    const out = packColumns([
      { start: 12, end: 13 },
      { start: 8, end: 9 },
    ]);
    expect(out.map((p) => p.index)).toEqual([0, 1]);
  });
});

describe("hourWindow", () => {
  it("shows 7 AM to 9 PM by default", () => {
    expect(hourWindow([])).toEqual({ from: 7, to: 21 });
  });
  it("opens earlier and later hours only when something is there", () => {
    expect(hourWindow([{ start: 5.5, end: 6.5 }, { start: 22, end: 23.99 }])).toEqual({ from: 5, to: 24 });
  });
});

describe("hourHeight", () => {
  it("fits up to 12 hours in the space, within limits", () => {
    expect(hourHeight(660, 14)).toBe(55);
    expect(hourHeight(2000, 14)).toBe(72);
    expect(hourHeight(200, 14)).toBe(48);
    expect(hourHeight(0, 14)).toBe(56);
  });
});

describe("splitByDay", () => {
  const zone = "America/Los_Angeles";
  it("keeps a same-day event whole", () => {
    const s = DateTime.fromISO("2026-12-01T18:00", { zone });
    expect(splitByDay(s, s.plus({ hours: 2 }))).toHaveLength(1);
  });
  it("splits an event that runs past midnight", () => {
    const s = DateTime.fromISO("2026-12-01T22:00", { zone });
    const parts = splitByDay(s, s.plus({ hours: 4 }));
    expect(parts.map((p) => p.day)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(parts[1].start.hour).toBe(0);
    expect(parts[1].end.hour).toBe(2);
  });
  it("doesn't add an empty piece when an event ends at midnight", () => {
    const s = DateTime.fromISO("2026-12-01T22:00", { zone });
    expect(splitByDay(s, s.plus({ hours: 2 }))).toHaveLength(1);
  });
});

describe("assignment copies", () => {
  it("matches Canvas feed titles with the class code in brackets", () => {
    expect(matchKey("Lab Report 3 [CHEM 101]")).toBe("lab report 3");
    expect(matchKey("Lab report 3")).toBe("lab report 3");
  });
  it("only matches on the same day", () => {
    const keys = new Set(["2026-12-01|lab report 3"]);
    expect(isAssignmentCopy("Lab Report 3 [CHEM 101]", "2026-12-01", keys)).toBe(true);
    expect(isAssignmentCopy("Lab Report 3 [CHEM 101]", "2026-12-02", keys)).toBe(false);
    expect(isAssignmentCopy("Cross Country practice", "2026-12-01", keys)).toBe(false);
  });
});

describe("month cells", () => {
  it("shows everything when it fits", () => {
    expect(monthCapacity(120, 3)).toBe(3);
  });
  it("keeps a row for +N more when it doesn't", () => {
    expect(monthCapacity(120, 9)).toBe(4);
  });
  it("always shows at least one item", () => {
    expect(monthCapacity(20, 4)).toBe(1);
  });
});

it("titleLines grows with the block", () => {
  expect(titleLines(20)).toBe(1);
  expect(titleLines(38)).toBe(2);
  expect(titleLines(60)).toBe(4);
});
