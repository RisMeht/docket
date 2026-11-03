import { describe, expect, it } from "vitest";
import { courseIdInPath, isAllowedCanvasPath } from "./gateway";

describe("canvas gateway allowlist", () => {
  it("allows student reads and writes", () => {
    expect(isAllowedCanvasPath("GET", "/courses/12/files")).toBe(true);
    expect(isAllowedCanvasPath("GET", "/users/self/activity_stream")).toBe(true);
    expect(isAllowedCanvasPath("POST", "/courses/12/discussion_topics/5/entries/9/replies")).toBe(true);
    expect(isAllowedCanvasPath("DELETE", "/calendar_events/44")).toBe(true);
    expect(isAllowedCanvasPath("GET", "/groups/9/discussion_topics/3/view")).toBe(true);
    expect(isAllowedCanvasPath("POST", "/groups/9/discussion_topics/3/entries")).toBe(true);
  });
  it("blocks tokens, accounts and unknown paths", () => {
    expect(isAllowedCanvasPath("GET", "/users/self/tokens")).toBe(false);
    expect(isAllowedCanvasPath("DELETE", "/users/self/tokens/1")).toBe(false);
    expect(isAllowedCanvasPath("POST", "/accounts/1/users")).toBe(false);
    expect(isAllowedCanvasPath("DELETE", "/courses/12")).toBe(false);
    expect(isAllowedCanvasPath("POST", "/courses/12/files")).toBe(false);
  });
  it("rejects traversal and odd characters", () => {
    expect(isAllowedCanvasPath("GET", "/courses/12/../users/self/tokens")).toBe(false);
    expect(isAllowedCanvasPath("GET", "/courses/12/files?x=1")).toBe(false);
    expect(isAllowedCanvasPath("GET", "/courses//12/files")).toBe(false);
  });
  it("finds the course in a path", () => {
    expect(courseIdInPath("/courses/77/files")).toBe("77");
    expect(courseIdInPath("/users/self/files")).toBeNull();
  });
  it("answers an invitation without owning the class yet", () => {
    expect(isAllowedCanvasPath("POST", "/courses/77/enrollments/5/accept")).toBe(true);
    expect(isAllowedCanvasPath("POST", "/courses/77/enrollments/5/reject")).toBe(true);
    expect(isAllowedCanvasPath("POST", "/courses/77/enrollments/5")).toBe(false);
    expect(courseIdInPath("/courses/77/enrollments/5/accept")).toBeNull();
    expect(courseIdInPath("/courses/77/enrollments/5/accept/x")).toBe("77");
  });
  it("follows discussions and reads class tools", () => {
    expect(isAllowedCanvasPath("PUT", "/courses/12/discussion_topics/3/subscribed")).toBe(true);
    expect(isAllowedCanvasPath("DELETE", "/groups/9/discussion_topics/3/subscribed")).toBe(true);
    expect(isAllowedCanvasPath("GET", "/courses/12/tabs")).toBe(true);
    expect(isAllowedCanvasPath("GET", "/groups/9/pages/meeting-notes")).toBe(true);
  });
});
