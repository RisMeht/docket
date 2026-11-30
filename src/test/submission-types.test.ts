import { describe, expect, it } from "vitest";
import { acceptsSentence, extensionAllowed, formatExtensions, primarySubmissionType } from "@/lib/submission-types";

describe("accepted submission types", () => {
  it("names every type the teacher turned on, never just one", () => {
    expect(primarySubmissionType(["online_text_entry"])?.label).toBe("Text answer");
    expect(primarySubmissionType(["online_upload", "online_text_entry"])?.label).toBe("File upload or text answer");
    expect(primarySubmissionType(["online_upload", "online_text_entry", "online_url"])?.label).toBe("File upload, text answer or link");
    expect(primarySubmissionType(["none"])?.label).toBe("No submission needed");
  });

  it("writes one plain sentence with file types and Canvas-only methods", () => {
    expect(acceptsSentence(["online_upload"], ["pdf", "docx"])).toBe("Accepts a file upload (PDF or DOCX).");
    expect(acceptsSentence(["online_text_entry", "online_url"])).toBe("Accepts a text answer or a link.");
    expect(acceptsSentence(["online_upload", "student_annotation"])).toBe("Accepts a file upload. Also takes an annotation on Canvas.");
    expect(acceptsSentence(["online_quiz"])).toBe("Takes a quiz on Canvas.");
    expect(acceptsSentence(["none"])).toBeNull();
  });

  it("checks file extensions like Canvas does", () => {
    expect(extensionAllowed("Essay.PDF", ["pdf"])).toBe(true);
    expect(extensionAllowed("essay.docx", [".pdf"])).toBe(false);
    expect(extensionAllowed("anything", null)).toBe(true);
    expect(formatExtensions(["pdf", ".docx", "jpg"])).toBe("PDF, DOCX or JPG");
  });
});
