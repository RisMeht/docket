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

describe("submission preview data", () => {
  const base = { attempt: 2, submitted_at: "2026-12-01T18:00:00Z", submission_type: "online_upload", workflow_state: "graded", late: true, user_id: 7,
    attachments: [{ id: 1, display_name: "Essay.pdf", url: "https://x/files/1", size: 2048, "content-type": "application/pdf" }] };
  it("keeps files, attempt, late, and rubric notes", () => {
    const v = toSubmissionView({ ...base, rubric_assessment: { a: { points: 4, comments: "Strong thesis" }, b: { points: 3, comments: "" }, c: { points: null } } } as never);
    expect(v.attempts[0]).toMatchObject({ attempt: 2, late: true });
    expect(v.attempts[0].files[0]).toMatchObject({ name: "Essay.pdf", size: 2048, contentType: "application/pdf" });
    expect(v.rubricPoints).toBe(7);
    expect(v.rubricRated).toBe(2);
    expect(v.rubricNotes).toEqual(["Strong thesis"]);
  });
  it("is empty, not broken, when nothing was turned in", () => {
    const v = toSubmissionView({ attempt: null, submitted_at: null, submission_type: null, workflow_state: "unsubmitted" } as never);
    expect(v.attempts).toEqual([]);
    expect(v.rubricRated).toBe(0);
    expect(v.rubricNotes).toEqual([]);
  });
});
