import { describe, expect, it } from "vitest";
import { goalStatus, goalsFromJson, withGoal } from "@/lib/grade-goals";

describe("grade goals", () => {
  it("keeps other settings when a goal changes", () => {
    const raw = JSON.stringify({ look: { theme: "dark" } });
    const next = withGoal(raw, "c1", 93);
    expect(JSON.parse(next).look).toEqual({ theme: "dark" });
    expect(goalsFromJson(next)).toEqual({ c1: 93 });
  });
  it("clears a goal with null", () => {
    const next = withGoal(withGoal(null, "c1", 90), "c1", null);
    expect(goalsFromJson(next)).toEqual({});
  });
  it("ignores junk", () => {
    expect(goalsFromJson("not json")).toEqual({});
    expect(goalsFromJson(JSON.stringify({ goals: { c1: 400 } }))).toEqual({});
  });
  it("says how close you are", () => {
    expect(goalStatus(94, 93)?.tone).toBe("good");
    expect(goalStatus(91.5, 93)).toEqual({ tone: "close", text: "1.5% to go" });
    expect(goalStatus(85, 93)?.tone).toBe("below");
    expect(goalStatus(null, 93)).toBeNull();
  });
});
