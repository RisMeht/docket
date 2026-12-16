import { describe, expect, it } from "vitest";
import { CHAPTERS, estimateSeconds, finishedChapters, formatEstimate, normalizeChapters, parseRun, parseSeenChapters, planFor, progressAt, welcomeLine } from "@/lib/tour";
import { TOUR_STEPS } from "@/components/onboarding/tour-context";

const KNOWN = new Set(CHAPTERS.flatMap((c) => c.steps));

describe("tour chapters", () => {
  it("every chapter step exists in the step table, once", () => {
    const all = CHAPTERS.flatMap((c) => c.steps);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(TOUR_STEPS[id]?.id).toBe(id);
    expect(Object.keys(TOUR_STEPS).sort()).toEqual([...all].sort());
  });

  it("always keeps the basics first and in tour order", () => {
    expect(normalizeChapters([])).toEqual(["basics"]);
    expect(normalizeChapters(["rewards", "plan"])).toEqual(["basics", "plan", "rewards"]);
    expect(normalizeChapters(["nope"])).toEqual(["basics"]);
  });

  it("a replayed chapter runs on its own", () => {
    expect(planFor(["look"], { only: true })).toEqual(["customize", "scenes", "look-close"]);
    expect(planFor(["look"])[0]).toBe("up-next");
  });
});

describe("progressAt", () => {
  const plan = planFor(["plan"]);
  it("names the chapter and the step inside it", () => {
    const p = progressAt(plan, plan.indexOf("plan-menu"));
    expect(p.chapter).toBe("plan");
    expect(p.stepInChapter).toBe(2);
    expect(p.chapterLength).toBe(3);
    expect(p.fill.map((f) => f.value)).toEqual([1, 2 / 3]);
  });
  it("clamps a bad index", () => {
    expect(progressAt(plan, 999).chapter).toBe("plan");
    expect(progressAt(plan, -3).stepInChapter).toBe(1);
  });
});

describe("estimates", () => {
  it("counts doing steps longer than reading ones", () => {
    expect(estimateSeconds(["a", "b"], new Set(["a"]))).toBe(14);
    expect(formatEstimate(30)).toBe("under a minute");
    expect(formatEstimate(70)).toBe("about a minute");
    expect(formatEstimate(150)).toBe("about 3 minutes");
  });
});

describe("finishedChapters", () => {
  it("only counts chapters passed all the way through", () => {
    const plan = planFor(["plan"]);
    expect(finishedChapters(plan, 0)).toEqual([]);
    expect(finishedChapters(plan, 7)).toEqual(["basics"]);
    expect(finishedChapters(plan, plan.length)).toEqual(["basics", "plan"]);
  });
});

describe("parseRun", () => {
  const now = 1_000_000_000;
  const ok = { phase: "steps", plan: ["up-next", "new-task"], index: 1, done: ["new-task"], at: now - 1000 };
  it("restores a recent run", () => {
    expect(parseRun(JSON.stringify(ok), now, KNOWN)).toEqual(ok);
  });
  it("drops old, broken or empty runs", () => {
    expect(parseRun(JSON.stringify({ ...ok, at: now - 31 * 60_000 }), now, KNOWN)).toBeNull();
    expect(parseRun("{not json", now, KNOWN)).toBeNull();
    expect(parseRun(JSON.stringify({ ...ok, phase: "dance" }), now, KNOWN)).toBeNull();
    expect(parseRun(JSON.stringify({ ...ok, plan: ["gone"] }), now, KNOWN)).toBeNull();
    expect(parseRun(null, now, KNOWN)).toBeNull();
  });
  it("cleans up steps that no longer exist and clamps the index", () => {
    const r = parseRun(JSON.stringify({ ...ok, plan: ["up-next", "gone"], index: 5, done: ["gone", "up-next"] }), now, KNOWN);
    expect(r).toEqual({ ...ok, plan: ["up-next"], index: 0, done: ["up-next"] });
  });
  it("keeps a welcome card with no plan", () => {
    expect(parseRun(JSON.stringify({ phase: "welcome", plan: [], index: 0, done: [], at: now }), now, KNOWN)?.phase).toBe("welcome");
  });
});

describe("parseSeenChapters", () => {
  it("reads only real chapter ids", () => {
    expect(parseSeenChapters(JSON.stringify(["look", "x", "basics"]))).toEqual(["basics", "look"]);
    expect(parseSeenChapters("oops")).toEqual([]);
    expect(parseSeenChapters(null)).toEqual([]);
  });
});

describe("welcomeLine", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  const day = (d: number) => new Date(now + d * 86400_000).toISOString();
  it("counts what's due this week across classes", () => {
    const line = welcomeLine({
      connected: true,
      now,
      assignments: [
        { dueAt: day(1), courseId: "a" },
        { dueAt: day(3), courseId: "b" },
        { dueAt: day(2), courseId: "b", done: true },
        { dueAt: day(10), courseId: "c" },
        { dueAt: day(-1), courseId: "c" },
      ],
    });
    expect(line).toContain("your 3 classes");
    expect(line).toContain("2 things due");
  });
  it("has a line for no Canvas, nothing yet, and a quiet week", () => {
    expect(welcomeLine({ connected: false, now, assignments: [] })).toContain("Connect Canvas");
    expect(welcomeLine({ connected: true, now, assignments: [] })).toContain("bringing in");
    expect(welcomeLine({ connected: true, now, assignments: [{ dueAt: day(9), courseId: "a" }] })).toContain("nothing is due this week");
  });
  it("never uses an em dash", () => {
    for (const c of CHAPTERS) expect(c.blurb + c.title).not.toMatch(/—/);
    for (const s of Object.values(TOUR_STEPS)) expect(s.title + s.body + (s.hint ?? "")).not.toMatch(/—/);
  });
});

describe("quick first-visit tour", () => {
  it("is three things, all real steps, with progress in its own order", async () => {
    const { QUICK_TOUR, progressAt, chaptersFor } = await import("@/lib/tour");
    const { TOUR_STEPS } = await import("@/components/onboarding/tour-context");
    expect(QUICK_TOUR.every((id) => id in TOUR_STEPS)).toBe(true);
    const first = progressAt(QUICK_TOUR, 0);
    expect(first.chapter).toBe("basics");
    expect(first.stepInChapter).toBe(1);
    expect(progressAt(QUICK_TOUR, QUICK_TOUR.length - 1).chapter).toBe("ask");
    expect(chaptersFor(false).some((c) => c.id === "rewards")).toBe(false);
    expect(chaptersFor(true).some((c) => c.id === "rewards")).toBe(true);
  });
});
