import { describe, expect, it } from "vitest";
import { toSubmissionView } from "./submissions";
const submission = { attempt: 1, submitted_at: "2026-10-27T12:00:00Z", submission_type: "media_recording", workflow_state: "submitted" };
describe("recording submission history", () => {
  it("preserves playback for the student's submitted recording", () => {
    const result = toSubmissionView({ ...submission, media_comment: { url: "https://media.school.edu/voice.mp4", media_type: "audio", display_name: "Reflection" } });
    expect(result.attempts[0].media).toEqual({ url: "https://media.school.edu/voice.mp4", kind: "audio", name: "Reflection" });
  });
  it("doesn't render an unsafe recording URL", () => {
    expect(toSubmissionView({ ...submission, media_comment: { url: "javascript:alert(1)" } }).attempts[0].media).toBeNull();
  });
});
