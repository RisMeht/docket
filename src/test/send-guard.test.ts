import { describe, expect, it } from "vitest";
import { checkDraftId, makeDraftId } from "@/lib/assistant/send-guard";

describe("assistant send guard", () => {
  const id = makeDraftId("u1", "comment", "midterm", "Sorry, wrong file!");
  it("accepts the exact draft the student saw", () => {
    expect(checkDraftId(id, "u1", "comment", "midterm", "Sorry, wrong file!")).toEqual({ ok: true });
  });
  it("refuses a different assignment, text, person or kind", () => {
    expect(checkDraftId(id, "u1", "comment", "oedipus", "Sorry, wrong file!").ok).toBe(false);
    expect(checkDraftId(id, "u1", "comment", "midterm", "Something else").ok).toBe(false);
    expect(checkDraftId(id, "u2", "comment", "midterm", "Sorry, wrong file!").ok).toBe(false);
    expect(checkDraftId(id, "u1", "reply", "midterm", "Sorry, wrong file!").ok).toBe(false);
  });
  it("refuses a missing or expired draft", () => {
    expect(checkDraftId(undefined, "u1", "comment", "midterm", "x")).toEqual({ ok: false, reason: "missing" });
    const old = makeDraftId("u1", "comment", "midterm", "x", Date.now() - 31 * 60_000);
    expect(checkDraftId(old, "u1", "comment", "midterm", "x")).toEqual({ ok: false, reason: "expired" });
  });
});
