import { describe, expect, it } from "vitest";
import { EMPTY_RULE, describeRule, parseRule, ruleSpec } from "@/lib/audience-rules";

describe("audience rules", () => {
  it("round-trips through the stored spec", () => {
    const r = { ...EMPTY_RULE, activity: "quiet14" as const, canvas: "connected" as const };
    expect(parseRule(ruleSpec(r))).toEqual(r);
    expect(parseRule("rule:{bad")).toBeNull();
    expect(parseRule("all")).toBeNull();
  });
  it("describes itself in words", () => {
    expect(describeRule(EMPTY_RULE)).toBe("Every active student");
    expect(describeRule({ ...EMPTY_RULE, activity: "active7", push: true })).toBe("Active this week, phone notifications on");
  });
});
