import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { untilLabel } from "@/components/today/up-next";

const tz = "America/Los_Angeles";
const at = (iso: string) => DateTime.fromISO(iso, { zone: tz });
const label = (now: string, due: string) => untilLabel(at(due).toMillis() - at(now).toMillis(), at(due), at(now));

describe("Up next countdown", () => {
  it("says hours and minutes within a day", () => {
    expect(label("2026-10-28T13:00", "2026-10-28T16:30")).toBe("in 3 h 30 min");
  });
  it("doesn't round tomorrow afternoon up to two days (the reported bug)", () => {
    expect(label("2026-10-28T01:07", "2026-10-29T16:00")).toBe("in 1 day 14 h");
  });
  it("says exactly one day at 24 hours", () => {
    expect(label("2026-10-28T09:00", "2026-10-29T09:00")).toBe("in 1 day");
  });
  it("counts calendar days further out, matching the weekday line", () => {
    expect(label("2026-10-28T22:00", "2026-10-31T08:00")).toBe("in 3 days");
  });
});
