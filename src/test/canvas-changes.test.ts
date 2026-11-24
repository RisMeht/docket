import { describe, expect, it } from "vitest";
import { changeBatchId } from "@/lib/canvas/change-notify";
import { parseChange } from "@/lib/canvas/changes";

describe("canvas changes", () => {
  it("reads back what change-notify writes", () => {
    expect(parseChange(changeBatchId("due", "a1", 1700000000000))).toEqual({ kind: "due", assignmentId: "a1" });
    expect(parseChange(changeBatchId("grade", "abc", 9.5))).toEqual({ kind: "grade", assignmentId: "abc" });
  });
  it("ignores other notifications", () => {
    expect(parseChange("broadcast:123")).toBeNull();
    expect(parseChange(null)).toBeNull();
    expect(parseChange("chg:weird:a1:1")).toBeNull();
  });
});
