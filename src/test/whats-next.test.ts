import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { askPrompt, dueLine, rankNext, type NextCandidate } from "@/lib/whats-next";

const tz = "America/Los_Angeles";
// Saturday Nov 28, 2026, 8 PM.
const now = DateTime.fromISO("2026-11-28T20:00", { zone: tz });
const at = (iso: string) => DateTime.fromISO(iso, { zone: tz }).toMillis();
let n = 0;
const c = (over: Partial<NextCandidate>): NextCandidate => ({
  kind: "assignment",
  id: `a${++n}`,
  title: `Thing ${n}`,
  course: "Math",
  color: "#f00",
  due: at("2026-11-30T13:55"),
  how: null,
  turnIn: true,
  starred: false,
  priority: null,
  estimate: null,
  missing: false,
  planned: null,
  ...over,
});

describe("What's next", () => {
  it("picks what's due within three hours over everything else", () => {
    const soon = c({ title: "Quiz", due: at("2026-11-28T22:00") });
    const planned = c({ title: "Plan", planned: 0 });
    const [first, second] = rankNext([planned, soon], now);
    expect(first.item.title).toBe("Quiz");
    expect(first.why).toBe("urgent");
    expect(first.tone).toBe("danger");
    expect(first.reason).toBe("Due at 10 PM, so this one comes first.");
    expect(second.why).toBe("planned");
  });

  it("follows today's plan in order and says so", () => {
    const b = c({ title: "B", planned: 1 });
    const a = c({ title: "A", planned: 0, estimate: 45 });
    const [first, second] = rankNext([b, a], now);
    expect(first.item.title).toBe("A");
    expect(first.reason).toBe("First on tonight's plan, with 1 more after it. It takes about 45 min.");
    expect(second.reason).toBe("Next on tonight's plan.");
  });

  it("puts recent late work before tomorrow, and leaves old late work to Catch up", () => {
    const late = c({ title: "Late", missing: true, due: at("2026-11-26T23:59") });
    const old = c({ title: "Old", missing: true, due: at("2026-11-10T23:59") });
    const tomorrow = c({ title: "Tomorrow", due: at("2026-11-29T09:00") });
    const picks = rankNext([tomorrow, old, late], now);
    expect(picks.map((p) => p.item.title)).toEqual(["Late", "Tomorrow"]);
    expect(dueLine(picks[0].item, now)).toBe("Was due Thursday at 11:59 PM");
    // Only the newest late thing; the rest stay in Catch up.
    const older = c({ title: "Older", missing: true, due: at("2026-11-25T23:59") });
    expect(rankNext([older, late, tomorrow], now).map((p) => p.item.title)).toEqual(["Late", "Tomorrow"]);
    expect(picks[0].when).toBe("2 days late");
    expect(picks[0].reason).toMatch(/^It was due Thursday\./);
    expect(picks[1].reason).toBe("Due tomorrow at 9 AM. Finish it tonight and the morning stays easy.");
  });

  it("raises flagged and big work over the plain soonest", () => {
    const plain = c({ title: "Plain", due: at("2026-11-30T09:00") });
    const big = c({ title: "Big", due: at("2026-12-02T09:00"), estimate: 120 });
    const flagged = c({ title: "Flagged", due: at("2026-12-03T09:00"), priority: "high" });
    expect(rankNext([plain, big, flagged], now).map((p) => p.why)).toEqual(["flagged", "big", "ahead"]);
    expect(rankNext([big], now)[0].reason).toBe("A big one (about 2 h) due Wednesday. Starting today splits it across a few days.");
  });

  it("matches the screenshot: nothing today, a test Monday", () => {
    const [p] = rankNext([c({ title: "Unit 3 MA/Test" })], now);
    expect(p.reason).toBe("Nothing is due today. Getting ahead on this means a calmer Monday.");
    expect(p.when).toBe("in 1 day 17 h");
    expect(dueLine(p.item, now)).toBe("Monday at 1:55 PM");
  });

  it("skips done-by-date, undated and far-off work", () => {
    expect(rankNext([c({ due: null }), c({ due: at("2027-01-20T09:00") }), c({ due: at("2026-11-28T19:00") })], now)).toEqual([]);
  });

  it("asks the assistant a real question", () => {
    expect(askPrompt([])).toMatch(/^Nothing is due/);
    expect(askPrompt(rankNext([c({ title: "Essay" })], now))).toMatch(/Docket picked Essay\./);
  });
});
