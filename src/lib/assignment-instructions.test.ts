import { describe, expect, it } from "vitest";
import { resolveAssignmentDescription } from "./assignment-instructions";

describe("assignment instructions", () => {
  it("shows Canvas instructions when the saved sync copy is empty", () => {
    expect(resolveAssignmentDescription(null, { description: "<p>Complete handout 13.</p>" })).toBe("<p>Complete handout 13.</p>");
  });
  it("uses current instructions instead of an older synced version", () => {
    expect(resolveAssignmentDescription("old", { description: "updated" })).toBe("updated");
  });
  it("keeps saved instructions while live details load or fail", () => {
    expect(resolveAssignmentDescription("saved", undefined)).toBe("saved");
    expect(resolveAssignmentDescription("saved", { discussion_topic: null })).toBe("saved");
  });
  it("honors a teacher removing instructions", () => {
    expect(resolveAssignmentDescription("removed", { description: null })).toBeNull();
    expect(resolveAssignmentDescription("removed", { description: "" })).toBeNull();
  });
  it("uses the discussion prompt when the assignment description is empty", () => {
    expect(resolveAssignmentDescription(null, { description: null, discussion_topic: { message: "<p>Discuss the reading.</p>" } })).toBe("<p>Discuss the reading.</p>");
  });
  it("keeps image and handout markup even without prose", () => {
    const html = '<p><a href="/courses/1/files/2">Handout</a></p><img src="/files/3/preview">';
    expect(resolveAssignmentDescription(null, { description: html })).toBe(html);
  });
});
