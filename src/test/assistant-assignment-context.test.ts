import { describe, expect, it } from "vitest";
import { assistantAssignmentContext, matchesAssistantStatus } from "@/lib/assistant/assignment-context";
import { greetingReply } from "@/lib/assistant/helpers";
import { countMissing } from "@/lib/counts";
import { classifyAssignment } from "@/lib/status";

const now = new Date("2026-10-25T23:20:00Z");
const tz = "America/Los_Angeles";
const assignment = (patch = {}) => ({ id: "a", name: "work on Quest", dueAt: new Date("2026-10-10T04:00:00Z"), submissionTypes: '["none"]', submissionStatus: "unsubmitted", excused: false, completedOverride: null as boolean | null, missingFlag: false, hidden: false, ...patch });

describe("assistant and Today assignment status agreement", () => {
  it("does not surface the screenshot's old nothing-to-turn-in item as missing or upcoming work", () => {
    const data = [assignment()];
    const context = assistantAssignmentContext(data, tz, now);
    const planner = data.map((a) => ({ ...a, status: classifyAssignment({ ...a, submissionTypes: JSON.parse(a.submissionTypes) }, tz, now) }));
    expect(context.missingCount).toBe(countMissing(planner));
    expect(context.missingCount).toBe(0);
    expect(context.rows).toEqual([]);
  });
  it("counts real missing and overdue work at any age, excluding hidden, completed and excused work", () => {
    const context = assistantAssignmentContext([
      assignment({ id: "old", dueAt: new Date("2025-01-01"), submissionTypes: '["online_url"]' }),
      assignment({ id: "flagged", missingFlag: true }),
      assignment({ id: "hidden", hidden: true, missingFlag: true }),
      assignment({ id: "done", completedOverride: true, missingFlag: true }),
      assignment({ id: "excused", excused: true, missingFlag: true }),
      assignment({ id: "submitted", submissionStatus: "submitted", submissionTypes: '["online_upload"]' }),
    ], tz, now);
    expect(context.missingCount).toBe(2);
    expect(context.rows.map((a) => a.id)).toEqual(["old", "flagged"]);
  });
  it("keeps the total correct when the preview is truncated and puts missing work first", () => {
    const context = assistantAssignmentContext(Array.from({ length: 45 }, (_, i) => assignment({ id: String(i), submissionTypes: '["online_upload"]' })), tz, now);
    expect(context.rows).toHaveLength(40);
    expect(context.missingCount).toBe(45);
  });
  it("includes upcoming work but not far-future, past informational or completed work", () => {
    const context = assistantAssignmentContext([
      assignment({ id: "next", dueAt: new Date("2026-10-28T17:00:00Z") }),
      assignment({ id: "far", dueAt: new Date("2027-01-01T17:00:00Z") }),
      assignment({ id: "paper", submissionTypes: '["on_paper"]' }),
      assignment(),
    ], tz, now);
    expect(context.rows.map((a) => a.id)).toEqual(["paper", "next"]);
    expect(context.missingCount).toBe(1);
  });
  it("uses Today's combined Missing meaning for the assistant list tool", () => {
    expect(matchesAssistantStatus({ status: "missing" }, "missing")).toBe(true);
    expect(matchesAssistantStatus({ status: "overdue" }, "missing")).toBe(true);
    expect(matchesAssistantStatus({ status: "upcoming" }, "missing")).toBe(false);
    expect(matchesAssistantStatus({ status: "completed" }, "missing")).toBe(false);
  });
});


describe("fresh greetings", () => {
  it("answers the screenshot's hi without inventing a missing count", () => {
    expect(greetingReply("hi", "Rishaan Mehta")).toBe("Hi Rishaan! What can I help you with?");
    expect(greetingReply("Hello, Docket!", "Maya Chen")).toBe("Hi Maya! What can I help you with?");
  });
  it("does not intercept questions or actions that happen to start with hi", () => {
    expect(greetingReply("Hi, what am I missing?", "Maya")).toBeNull();
    expect(greetingReply("Hello, mark my essay done", "Maya")).toBeNull();
  });
});
