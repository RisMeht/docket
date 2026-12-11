import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { parseTask } from "@/lib/parse-task";

// Thursday, Dec 10 2026, 3 pm.
const now = DateTime.fromISO("2026-12-10T15:00:00") as DateTime<true>;
const day = (t: string) => parseTask(t, now).due?.toISODate() ?? null;

describe("natural-language quick add", () => {
  it("pulls the day, time and priority out of the title", () => {
    const p = parseTask("essay due friday at 5pm high priority", now);
    expect(p.title).toBe("essay");
    expect(p.due?.toFormat("yyyy-MM-dd HH:mm")).toBe("2026-12-11 17:00");
    expect(p.hasTime).toBe(true);
    expect(p.priority).toBe("high");
  });
  it("understands tomorrow, short day names after by, and next week", () => {
    expect(day("lab report tomorrow")).toBe("2026-12-11");
    expect(parseTask("read ch 4 by sat", now).title).toBe("read ch 4");
    expect(day("read ch 4 by sat")).toBe("2026-12-12");
    expect(day("quiz review next monday low priority")).toBe("2026-12-14");
    expect(parseTask("quiz review next monday low priority", now).priority).toBe("low");
  });
  it("a time alone means today, and no time means end of day", () => {
    expect(parseTask("call mom at 7pm", now).due?.toFormat("yyyy-MM-dd HH:mm")).toBe("2026-12-10 19:00");
    expect(parseTask("lab report tomorrow", now).hasTime).toBe(false);
  });
  it("leaves ordinary words alone", () => {
    const p = parseTask("draw the sun", now);
    expect(p).toMatchObject({ title: "draw the sun", due: null, priority: null });
  });
});
