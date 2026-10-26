import { describe, expect, it } from "vitest";
import { acceptsCanvasSubmission, canvasSubmissionWindow, hasCanvasSubmission, needsCanvasSubmission } from "@/lib/status";

const base = { dueAt: null, submissionTypes: ["online_url"], submissionStatus: "graded", submittedAt: null, excused: false, missingFlag: false, completedOverride: false };

describe("Canvas submission capability and evidence", () => {
  it("a graded zero without a submitted timestamp still needs the URL", () => {
    expect(acceptsCanvasSubmission(base.submissionTypes)).toBe(true);
    expect(hasCanvasSubmission(base)).toBe(false);
    expect(needsCanvasSubmission(base)).toBe(true);
  });
  it("marking done in Docket does not remove the ability to submit a link", () => {
    const a = { ...base, completedOverride: true };
    expect(needsCanvasSubmission(a)).toBe(false);
    expect(acceptsCanvasSubmission(a.submissionTypes)).toBe(true);
    expect(hasCanvasSubmission(a)).toBe(false);
  });
  it("recognizes a real graded submission even after manually reopening it", () => {
    const a = { ...base, submittedAt: "2026-10-23T19:00:00Z" };
    expect(hasCanvasSubmission(a)).toBe(true);
    expect(needsCanvasSubmission(a)).toBe(false);
  });
  it.each(["submitted", "pending_review"])("recognizes %s before a timestamp arrives", (submissionStatus) => {
    expect(hasCanvasSubmission({ ...base, submissionStatus })).toBe(true);
    expect(needsCanvasSubmission({ ...base, submissionStatus })).toBe(false);
  });
  it.each([["none"], ["not_graded"], ["on_paper"], []])("keeps offline/informational types out of Canvas submission", (...types) => {
    expect(acceptsCanvasSubmission(types)).toBe(false);
    expect(needsCanvasSubmission({ ...base, submissionTypes: types })).toBe(false);
  });
  it("supports a real online method even alongside none, and respects an excusal", () => {
    expect(acceptsCanvasSubmission(["none", "online_url"])).toBe(true);
    expect(needsCanvasSubmission({ ...base, excused: true })).toBe(false);
  });
});


describe("submission availability", () => {
  const now = new Date("2026-10-25T23:00:00Z");
  it("does not close overdue work without a lock date", () => {
    expect(canvasSubmissionWindow({}, now)).toBe("open");
  });
  it("closes at the exact lock time", () => {
    expect(canvasSubmissionWindow({ lockAt: now }, now)).toBe("locked");
  });
  it("waits until the unlock time and opens at that time", () => {
    expect(canvasSubmissionWindow({ unlockAt: "2026-10-26T00:00:00Z" }, now)).toBe("not_open");
    expect(canvasSubmissionWindow({ unlockAt: now }, now)).toBe("open");
  });
});
