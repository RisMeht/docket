import { describe, expect, it } from "vitest";
import { checkAction, describeAction, needsOk, sealAction, stableJson } from "@/lib/assistant/approvals";

describe("approvals", () => {
  it("seals the exact action, whatever the key order", () => {
    const seal = sealAction("u1", "create_task", { title: "Essay", dueAtText: "friday" });
    expect(checkAction(seal, "u1", "create_task", { dueAtText: "friday", title: "Essay" })).toEqual({ ok: true });
    expect(checkAction(seal, "u1", "create_task", { title: "Essay 2", dueAtText: "friday" }).ok).toBe(false);
    expect(checkAction(seal, "u2", "create_task", { title: "Essay", dueAtText: "friday" }).ok).toBe(false);
    expect(checkAction(seal, "u1", "update_task", { title: "Essay", dueAtText: "friday" }).ok).toBe(false);
    expect(stableJson({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe('{"a":[1,{"c":3,"d":2}],"b":1}');
  });
  it("asks only for changes", () => {
    expect(needsOk("create_task", {})).toBe(true);
    expect(needsOk("docket_action", { action: "christmas_mode", value: true })).toBe(true);
    expect(needsOk("docket_action", { action: "open_tool", tool: "flashcards" })).toBe(false);
    expect(needsOk("manage_lists", { action: "list" })).toBe(false);
    expect(needsOk("search", {})).toBe(false);
  });
  it("says plainly what will happen", () => {
    expect(describeAction("docket_action", { action: "christmas_mode", value: true }).title).toBe("Turn Christmas mode on");
    expect(describeAction("set_assignments_done", { assignmentIds: ["a"], completed: true }, { a: "Lab 4" }).title).toBe("Mark “Lab 4” done");
  });
});
