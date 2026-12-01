import { describe, expect, it } from "vitest";
import { areaFor, deviceLine, readMeta, splitLegacy, topWishes, wishWords } from "@/lib/feedback";
import { broadcastIdeas } from "@/lib/broadcast-ideas";

describe("feedback", () => {
  it("maps pages to parts of Docket", () => {
    expect(areaFor("/today")).toBe("today");
    expect(areaFor("/calendar?view=week")).toBe("calendar");
    expect(areaFor("/rewards?tab=browse")).toBe("rewards");
    expect(areaFor(null)).toBe("other");
  });

  it("reads old prefixed reports", () => {
    expect(splitLegacy("[Guide] [Idea] dark mode")).toEqual({ text: "dark mode", idea: true, guide: true });
    const m = readMeta(null, { message: "[Idea] x", pageUrl: "/grades", resolvedAt: new Date() });
    expect(m).toMatchObject({ kind: "idea", area: "grades", status: "fixed" });
  });

  it("reads stored meta and ignores junk values", () => {
    const m = readMeta(JSON.stringify({ kind: "bug", severity: "blocking", status: "planned", area: "nope" }), { message: "x", pageUrl: "/inbox", resolvedAt: null });
    expect(m).toMatchObject({ kind: "bug", severity: "blocking", status: "planned", area: "inbox" });
    expect(readMeta("{bad", { message: "x", pageUrl: null, resolvedAt: null }).status).toBe("new");
  });

  it("describes a device", () => {
    expect(deviceLine({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile Safari/604.1", w: 390, h: 844, version: "2.12.0" })).toBe("Safari · iOS · 390×844 · v2.12.0");
    expect(deviceLine(undefined)).toBeNull();
  });

  it("groups wishes into themes", () => {
    expect(wishWords("I want a study timer!")).toEqual(["study", "timer"]);
    const t = topWishes(["a study timer", "Study planner for tests", "dark mode", "timer for focus"]);
    expect(t.map((x) => x.word)).toEqual(["study", "timer"]);
    expect(t[0].count).toBe(2);
  });
});

describe("broadcast ideas", () => {
  const base = { counts: { canvas_stale: 2, dormant14: 0, never_used: 0, no_canvas: 0 }, latestVersion: "2.12.0" };
  it("suggests a rating check-in when none was sent lately", () => {
    const ideas = broadcastIdeas({ ...base, now: new Date("2026-11-10T12:00:00"), sent: [] });
    expect(ideas.map((i) => i.template)).toEqual(["rate", "fix", "release"]);
  });
  it("skips what was already sent and caps at three", () => {
    const now = new Date("2026-12-05T12:00:00");
    const ideas = broadcastIdeas({ ...base, counts: { ...base.counts, canvas_stale: 0 }, now, sent: [{ kind: "rate", title: "Check-in", createdAt: "2026-12-01" }, { kind: "popup", title: "What's new in Docket 2.12.0", createdAt: "2026-12-01" }] });
    expect(ideas.map((i) => i.template)).toEqual(["holidays", "finals"]);
  });
});

describe("sortFeedback", () => {
  it("splits praise from a request in one sentence", async () => {
    const { sortFeedback } = await import("@/lib/feedback");
    expect(sortFeedback("I love the calendar but I wish it had a week view")).toEqual([
      { tone: "like", text: "I love the calendar" },
      { tone: "want", text: "but I wish it had a week view" },
    ]);
  });
  it("tags problems, joins untagged sentences, and uses the fallback", async () => {
    const { sortFeedback } = await import("@/lib/feedback");
    expect(sortFeedback("Grades page is slow. It takes forever. Great app!").map((p) => p.tone)).toEqual(["problem", "like"]);
    expect(sortFeedback("Dark mode toggle in the top bar", "want")).toEqual([{ tone: "want", text: "Dark mode toggle in the top bar" }]);
    expect(sortFeedback("I would like a widget").map((p) => p.tone)).toEqual(["want"]);
    expect(sortFeedback("")).toEqual([]);
  });
});

describe("wishTone", () => {
  it("tells praise, requests and throwaway answers apart", async () => {
    const { wishTone } = await import("@/lib/feedback");
    const cases: [string, string][] = [
      ["better than canvas", "like"], ["Simplicity", "like"], ["the today page", "like"], ["everything", "like"],
      ["prediction", "want"], ["study timere", "want"], ["better calender", "want"], ["Night plan", "want"],
      ["more detailed task/assignment making for yourself", "want"], ["Some way to enter amounts of time it took", "want"],
      ["yay", "note"], ["hhhh", "note"], ["jjojbjkbkjb", "note"], ["name one feature", "note"], ["I haven't tried it yet", "note"],
      ["RISHOTS U SUCK", "problem"],
    ];
    for (const [w, tone] of cases) expect([w, wishTone(w)]).toEqual([w, tone]);
  });
});
