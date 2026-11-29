import { afterEach, describe, expect, it, vi } from "vitest";
import { acceptsSentence, docExportFormat, extensionAllowed, formatExtensions, googleDocRoute, primarySubmissionType } from "@/lib/submission-types";
import { Drive, countWords, GoogleDocsError } from "@/lib/google-docs";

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

describe("Google Doc routing", () => {
  it("turns a Doc in as a PDF when files are open, Word when only Word is", () => {
    expect(docExportFormat(null)).toBe("pdf");
    expect(docExportFormat(["docx", "pdf"])).toBe("pdf");
    expect(docExportFormat(["docx"])).toBe("docx");
    expect(docExportFormat(["jpg"])).toBeNull();
  });

  it("falls back to a link, and offers nothing the teacher didn't enable", () => {
    expect(googleDocRoute(["online_upload", "online_url"], null)).toEqual({ type: "online_upload", format: "pdf" });
    expect(googleDocRoute(["online_upload", "online_url"], ["png"])).toEqual({ type: "online_url" });
    expect(googleDocRoute(["online_url"], null)).toEqual({ type: "online_url" });
    expect(googleDocRoute(["online_upload"], ["mp4"])).toBeNull();
    expect(googleDocRoute(["online_text_entry"], null)).toBeNull();
  });
});

describe("Drive client", () => {
  afterEach(() => vi.unstubAllGlobals());
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  it("only returns a Doc that Docket made for this assignment", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ id: "doc_1234567890", name: "Essay", modifiedTime: "2026-11-29T10:00:00Z", appProperties: { docketAssignment: "a2" } })));
    const drive = new Drive("tok", "kid@school.edu");
    await expect(drive.getForAssignment("doc_1234567890", "a1")).rejects.toBeInstanceOf(GoogleDocsError);
    const doc = await drive.getForAssignment("doc_1234567890", "a2");
    expect(doc.url).toContain("authuser=kid%40school.edu");
    await expect(drive.getForAssignment("../etc", "a2")).rejects.toBeInstanceOf(GoogleDocsError);
  });

  it("shares with the school when anyone-with-link is blocked", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      calls.push(body.type);
      return body.type === "anyone" ? json({ error: { errors: [{ reason: "sharingRestricted" }] } }, 403) : json({ id: "p" });
    }));
    expect(await new Drive("tok", "kid@school.edu").shareForGrading("doc_1234567890")).toBe("domain");
    expect(calls).toEqual(["anyone", "domain"]);
  });

  it("asks to reconnect when Google drops the grant", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 401)));
    await expect(new Drive("tok", "").findForAssignment("a1")).rejects.toMatchObject({ reconnect: true });
  });

  it("counts real words in an exported Doc", () => {
    expect(countWords("﻿")).toBe(0);
    expect(countWords("﻿The quick  fox.\n\n— 42")).toBe(4);
  });
});
