import { describe, expect, it } from "vitest";
import { findSources, pickSources, googleDoc, googleExportUrl, type Source } from "@/lib/material/sources";
import { fitMaterial, clipAtSentence } from "@/lib/material/trim";
import { materialLine, mergeReports } from "@/lib/material/summary-line";

const BASE = "https://school.instructure.com";

describe("findSources", () => {
  const html = `
    <p>Read the <a class="instructure_file_link" href="${BASE}/courses/12/files/345?wrap=1" data-api-endpoint="${BASE}/api/v1/courses/12/files/345" title="Lab handout.pdf">Lab handout.pdf</a> first.</p>
    <p>Slides: <a href="https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/edit#slide=id.p">Unit 3 slides</a></p>
    <p>Background: <a href="https://en.wikipedia.org/wiki/Density#History">Density</a> and https://example.com/article.</p>
    <p>Watch <a href="https://www.youtube.com/watch?v=abc">this video</a>.</p>
    <p><a href="/courses/12/pages/safety-rules">Safety rules</a> and <a href="/courses/12/modules">Modules</a></p>
    <img src="/courses/12/files/999/preview" alt="diagram.png">
    <img src="https://cdn.example.com/banner.png">
    <iframe src="https://school.instructure.com/media_objects_iframe/m-123"></iframe>
    <a href="mailto:teacher@school.org">Email me</a>
    <a href="${BASE}/courses/12/files/345/download">Lab handout again</a>`;

  it("finds Canvas files, Canvas pages, Google files and links, skipping videos", () => {
    const { sources, skipped } = findSources(html, BASE);
    const kinds = sources.map((s) => s.kind);
    expect(kinds.filter((k) => k === "canvas-file")).toHaveLength(2); // the handout once, and the diagram
    expect(sources.find((s) => s.kind === "canvas-file" && !s.inline)).toMatchObject({ fileId: "345", courseId: "12", label: "Lab handout.pdf" });
    expect(sources.find((s) => s.kind === "canvas-file" && s.inline)).toMatchObject({ fileId: "999" });
    expect(sources.find((s) => s.kind === "google")).toMatchObject({ doc: "presentation", id: "1AbCdEfGhIjKlMnOp", label: "Unit 3 slides" });
    expect(sources.find((s) => s.kind === "canvas-page")).toMatchObject({ slug: "safety-rules", label: "Safety rules" });
    expect(sources.filter((s) => s.kind === "web").map((s) => (s as { url: string }).url)).toEqual(["https://en.wikipedia.org/wiki/Density", "https://example.com/article"]);
    expect(skipped.map((s) => s.reason)).toEqual(["video", "video"]);
    // Navigation links, mail links and decorative pictures aren't material.
    expect(JSON.stringify(sources)).not.toContain("modules");
    expect(JSON.stringify(sources)).not.toContain("mailto");
    expect(JSON.stringify(sources)).not.toContain("banner");
  });
  it("handles an empty description", () => {
    expect(findSources(null, BASE)).toEqual({ sources: [], skipped: [] });
  });
});

describe("pickSources", () => {
  it("reads files first and caps at 6, reporting the rest", () => {
    const web = (n: number): Source => ({ kind: "web", url: `https://e.com/${n}`, label: `e${n}` });
    const sources: Source[] = [web(1), web(2), { kind: "canvas-file", fileId: "9", label: "pic", inline: true }, web(3), { kind: "google", doc: "document", id: "x".repeat(12), url: "", label: "Doc" }, web(4), { kind: "canvas-file", fileId: "1", label: "Handout" }, web(5)];
    const { picked, skipped } = pickSources(sources, 6);
    expect(picked).toHaveLength(6);
    expect(picked[0]).toMatchObject({ label: "Handout" });
    expect(picked[1]).toMatchObject({ label: "Doc" });
    expect(picked[2]).toMatchObject({ label: "pic" });
    expect(skipped).toEqual([{ label: "2 more sources", reason: "limit of 6" }]);
  });
});

describe("Google links", () => {
  it("recognises Docs, Slides, Sheets and Drive files and builds their text export", () => {
    expect(googleDoc("https://docs.google.com/document/d/1abcdefghijk/edit?usp=sharing")).toEqual({ doc: "document", id: "1abcdefghijk" });
    expect(googleDoc("https://docs.google.com/document/u/0/d/1abcdefghijk/view")).toEqual({ doc: "document", id: "1abcdefghijk" });
    expect(googleDoc("https://docs.google.com/spreadsheets/d/1abcdefghijk/edit")).toEqual({ doc: "spreadsheet", id: "1abcdefghijk" });
    expect(googleDoc("https://drive.google.com/file/d/1abcdefghijk/view")).toEqual({ doc: "drive", id: "1abcdefghijk" });
    expect(googleDoc("https://drive.google.com/open?id=1abcdefghijk")).toEqual({ doc: "drive", id: "1abcdefghijk" });
    expect(googleDoc("https://example.com/document/d/1abcdefghijk")).toBeNull();
    expect(googleExportUrl("document", "ID")).toBe("https://docs.google.com/document/d/ID/export?format=txt");
    expect(googleExportUrl("presentation", "ID")).toBe("https://docs.google.com/presentation/d/ID/export/txt");
  });
});

describe("fitMaterial (trimming)", () => {
  const long = (word: string, n: number) => Array.from({ length: n }, (_, i) => `${word} sentence ${i}.`).join(" ");

  it("keeps everything when it fits, description first, links last", () => {
    const out = fitMaterial([
      { kind: "link", label: "Wiki", text: "Link text." },
      { kind: "attachment", label: "Handout.pdf", text: "Handout text." },
      { kind: "description", label: "", text: "Do the lab." },
    ], 10_000);
    expect(out.trimmed).toBe(false);
    expect(out.text.indexOf("Assignment instructions")).toBeLessThan(out.text.indexOf("Assignment file: Handout.pdf"));
    expect(out.text.indexOf("Handout.pdf")).toBeLessThan(out.text.indexOf("Linked page: Wiki"));
  });
  it("never goes over the budget and gives every source a share", () => {
    const out = fitMaterial([
      { kind: "description", label: "", text: long("Instructions", 120) },
      { kind: "attachment", label: "Big.pdf", text: long("Handout", 4000) },
      { kind: "link", label: "Article", text: long("Article", 4000) },
    ], 12_000, 1_500);
    expect(out.text.length).toBeLessThanOrEqual(12_000);
    expect(out.trimmed).toBe(true);
    const by = Object.fromEntries(out.included.map((x) => [x.kind, x]));
    expect(by.link.chars).toBeGreaterThan(1_000); // the link still gets its share
    expect(by.description.cut).toBe(false); // instructions are kept whole first
    expect(by.attachment.chars).toBeGreaterThan(by.link.chars); // files beat links
  });
  it("drops empty pieces and handles nothing at all", () => {
    expect(fitMaterial([{ kind: "notes", label: "", text: "   " }], 1000)).toEqual({ text: "", trimmed: false, included: [] });
  });
  it("cuts at a sentence when one is near the end", () => {
    expect(clipAtSentence("Alpha beta gamma delta. Epsilon zeta", 26)).toBe("Alpha beta gamma delta.");
    expect(clipAtSentence("One two. Three four five six", 12)).toBe("One two. Thr"); // no break near the end: a plain cut
    expect(clipAtSentence("abc", 10)).toBe("abc");
  });
});

describe("materialLine", () => {
  it("says what was read and skipped, briefly", () => {
    expect(materialLine({
      read: [{ label: "Lab handout.pdf", kind: "file" }, { label: "Wikipedia", kind: "link" }],
      skipped: [{ label: "x", reason: "video" }, { label: "y", reason: "private Google Doc" }],
    })).toBe("Read: Lab handout.pdf, 1 link. Skipped: video, private Google Doc");
    expect(materialLine({ read: [], skipped: [{ label: "a", reason: "video" }, { label: "b", reason: "video" }] })).toBe("Skipped: 2 videos");
    expect(materialLine({ read: [{ label: "a", kind: "link" }, { label: "b", kind: "link" }], skipped: [] })).toBe("Read: 2 links.");
    expect(materialLine({ read: [], skipped: [] })).toBe("");
    expect(materialLine(null)).toBe("");
  });
  it("shortens long names and counts extras", () => {
    const line = materialLine({ read: ["A very long handout name that goes on and on.pdf", "b.pdf", "c.pdf", "d.pdf", "e.pdf"].map((label) => ({ label, kind: "file" as const })), skipped: [] });
    expect(line).toContain("…");
    expect(line).toContain("2 more");
  });
  it("merges an upload with an assignment's sources without repeats", () => {
    const merged = mergeReports({ read: [{ label: "notes.pdf", kind: "upload" }], skipped: [] }, { read: [{ label: "notes.pdf", kind: "upload" }, { label: "Lab.pdf", kind: "file" }], skipped: [{ label: "v", reason: "video" }] });
    expect(merged.read.map((r) => r.label)).toEqual(["notes.pdf", "Lab.pdf"]);
    expect(merged.skipped).toHaveLength(1);
  });
});
