import { describe, expect, it } from "vitest";
import { aboutMinutes, acceptAiPlan, buildFirstPlan, guessMinutes, shortTitle } from "@/lib/first-plan";

const now = new Date("2026-12-08T03:00:00Z"); // Dec 7, 7pm in Los Angeles
const tz = "America/Los_Angeles";
const h = (hours: number) => now.getTime() + hours * 3_600_000;
const work = [
  { id: "a", title: "Lab write-up", course: "Chemistry", due: h(20), points: 20 },
  { id: "b", title: "Read chapter 6", course: "AP Bio", due: h(4), points: 5 },
  { id: "c", title: "Reconstruction essay", course: "US History", due: h(50), points: 100 },
  { id: "d", title: "Quiz 4", course: "Spanish", due: h(150), points: 10 },
];

describe("first plan", () => {
  it("guesses time from the name", () => {
    expect(guessMinutes("Reconstruction essay")).toBe(60);
    expect(guessMinutes("Lab 3 write-up")).toBe(45);
    expect(guessMinutes("Read chapter 6")).toBe(30);
    expect(guessMinutes("Quiz 4")).toBe(15);
    expect(aboutMinutes(75)).toBe("about 1 hr 15 min");
    expect(aboutMinutes(43)).toBe("about 45 min");
  });

  it("plans tonight, soonest first, about 90 minutes at most", () => {
    const plan = buildFirstPlan(work, { now, timezone: tz });
    expect(plan.day).toBe("2026-12-07");
    expect(plan.picks.map((p) => p.id)).toEqual(["b", "a"]);
    expect(plan.text).toBe("Tonight: 2 things, about 1 hr 15 min. Start with Read chapter 6 for AP Bio.");
  });

  it("follows their goal and study time", () => {
    // Due in the next day always comes first; the goal orders the rest.
    expect(buildFirstPlan(work, { now, timezone: tz, goal: "grades" }).picks.map((p) => p.id)).toEqual(["b", "a"]);
    const later = [{ ...work[0], due: h(51) }, { ...work[1], due: h(35) }, { ...work[2], due: h(60) }];
    expect(buildFirstPlan(later, { now, timezone: tz, goal: "grades" }).picks[0].id).toBe("c");
    expect(buildFirstPlan(later, { now, timezone: tz, goal: "calm" }).picks[0].id).toBe("b");
    expect(buildFirstPlan(work, { now, timezone: tz, goal: "ahead" }).picks.length).toBeGreaterThan(0);
    const morning = buildFirstPlan(work, { now, timezone: tz, study: "morning" });
    expect(morning.day).toBe("2026-12-08");
    expect(morning.text.startsWith("Tomorrow morning:")).toBe(true);
  });

  it("is kind when nothing is due soon", () => {
    expect(buildFirstPlan([work[3]], { now, timezone: tz }).text).toMatch(/head start on Quiz 4, due Monday/);
    expect(buildFirstPlan([], { now, timezone: tz }).text).toMatch(/all clear/);
  });

  it("only takes AI wording that keeps to the plan", () => {
    const plan = buildFirstPlan(work, { now, timezone: tz });
    expect(acceptAiPlan("Tonight you have 2 things. Start with Read chapter 6 — it's short.", plan)).toBe("Tonight you have 2 things. Start with Read chapter 6, it's short.");
    expect(acceptAiPlan("Do your homework!", plan)).toBeNull();
    expect(acceptAiPlan("x".repeat(400), plan)).toBeNull();
  });
  it("keeps long Canvas titles to one glance", () => {
    expect(shortTitle("Lab report")).toBe("Lab report");
    const long = shortTitle("Read chapters 12 through 15 of The Brief Wondrous Life of Oscar Wao and annotate every page");
    expect(long.length).toBeLessThanOrEqual(57);
    expect(long.endsWith("…")).toBe(true);
    expect(long.startsWith("Read chapters 12 through 15")).toBe(true);
    expect(shortTitle("AP Computer Science Principles (Section 3) - Fall 2026", 40)).toBe("AP Computer Science Principles (Section…");
  });
});
