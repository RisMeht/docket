import { describe, expect, it } from "vitest";
import { matchAssignment, type MatchCandidate } from "@/lib/material/match";
import { checkUpload, cleanChatFiles, uploadKind } from "@/lib/material/uploads";

const NOW = Date.parse("2026-12-06T18:00:00Z");
const day = 86_400_000;
const a = (id: string, name: string, courseName: string, dueInDays: number | null, courseCode: string | null = null): MatchCandidate => ({ id, name, courseName, courseCode, dueAt: dueInDays == null ? null : new Date(NOW + dueInDays * day) });

const LIST = [
  a("lab1", "Lab 1: Measurement", "Chemistry", -40, "CHEM"),
  a("lab3", "Lab 3: Density", "Chemistry", 3, "CHEM"),
  a("lab4", "Lab 4: Gas Laws", "Chemistry", 20, "CHEM"),
  a("photo", "Photosynthesis worksheet", "Biology", 2, "BIO"),
  a("essay", "Gatsby essay draft", "English 10", 5, "ENG"),
  a("quizA", "Unit 5 quiz review", "Algebra II", 1, "MATH"),
  a("quizB", "Unit 5 quiz review", "Geometry", 1, "GEO"),
];

describe("matchAssignment (Ask Docket finds the assignment)", () => {
  it("picks the lab that's due around now", () => {
    expect(matchAssignment("help me study for the lab", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "lab3" } });
  });
  it("respects a number", () => {
    expect(matchAssignment("lab 4", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "lab4" } });
    expect(matchAssignment("lab 1", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "lab1" } });
  });
  it("matches a topic word or its start", () => {
    expect(matchAssignment("what does the photosynthesis handout say", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "photo" } });
    expect(matchAssignment("photosynth", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "photo" } });
    expect(matchAssignment("gatsby", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "essay" } });
  });
  it("uses the class to break a tie", () => {
    expect(matchAssignment("geometry unit 5 quiz", LIST, NOW)).toMatchObject({ kind: "match", assignment: { id: "quizB" } });
  });
  it("asks when two match equally", () => {
    const r = matchAssignment("unit 5 quiz review", LIST, NOW);
    expect(r.kind).toBe("choose");
    if (r.kind === "choose") expect(r.options.map((o) => o.id).sort()).toEqual(["quizA", "quizB"]);
  });
  it("says none rather than guessing", () => {
    expect(matchAssignment("french vocabulary", LIST, NOW)).toEqual({ kind: "none" });
    expect(matchAssignment("help me with the assignment", LIST, NOW)).toEqual({ kind: "none" });
    expect(matchAssignment("lab", [], NOW)).toEqual({ kind: "none" });
  });
});

const MB = 1024 * 1024;

describe("upload limits", () => {
  it("accepts PDF, Word, PowerPoint, text and pictures", () => {
    expect(uploadKind("a.pdf", "")).toBe("pdf");
    expect(uploadKind("a.DOCX", "")).toBe("docx");
    expect(uploadKind("a", "application/vnd.openxmlformats-officedocument.presentationml.presentation")).toBe("pptx");
    expect(uploadKind("photo.HEIC", "")).toBe("image");
    expect(uploadKind("notes.md", "")).toBe("text");
    expect(uploadKind("movie.mp4", "video/mp4")).toBeNull();
  });
  it("refuses files over 10 MB, empty files and unknown types", () => {
    const none = { count: 0, images: 0 };
    expect(checkUpload({ name: "a.pdf", size: 10 * MB, type: "application/pdf" }, none)).toEqual({ ok: true, kind: "pdf" });
    expect(checkUpload({ name: "a.pdf", size: 10 * MB + 1, type: "application/pdf" }, none)).toMatchObject({ ok: false, error: expect.stringContaining("over 10 MB") });
    expect(checkUpload({ name: "a.pdf", size: 0, type: "" }, none)).toMatchObject({ ok: false });
    expect(checkUpload({ name: "old.doc", size: 100, type: "" }, none)).toMatchObject({ ok: false, error: expect.stringContaining("save it as PDF") });
    expect(checkUpload({ name: "x.exe", size: 100, type: "" }, none)).toMatchObject({ ok: false });
  });
  it("caps files per chat at 6 and pictures at 3", () => {
    expect(checkUpload({ name: "a.pdf", size: 10, type: "" }, { count: 6, images: 0 })).toMatchObject({ ok: false, error: expect.stringContaining("6 files") });
    expect(checkUpload({ name: "a.png", size: 10, type: "" }, { count: 3, images: 3 })).toMatchObject({ ok: false, error: expect.stringContaining("3 pictures") });
    expect(checkUpload({ name: "a.pdf", size: 10, type: "" }, { count: 3, images: 3 })).toMatchObject({ ok: true });
  });
  it("the server only trusts well-formed files within the limits", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const files = cleanChatFiles([
      { id: "1", name: "notes.pdf", kind: "text", text: "x".repeat(40_000) },
      { id: "2", name: "pic.png", kind: "image", dataUrl: png },
      { id: "3", name: "evil.svg", kind: "image", dataUrl: "data:image/svg+xml;base64,PHN2Zz4=" },
      { id: "4", name: "huge.png", kind: "image", dataUrl: `data:image/png;base64,${"A".repeat(1_500_000)}` },
      { id: "5", name: "", kind: "text", text: "no name" },
      { id: "6", name: "empty.txt", kind: "text", text: "   " },
      "junk",
      { id: "7", name: "b.png", kind: "image", dataUrl: png },
      { id: "8", name: "c.png", kind: "image", dataUrl: png },
    ]);
    expect(files.map((f) => f.name)).toEqual(["notes.pdf", "pic.png"]);
    expect(files[0]).toMatchObject({ kind: "text", truncated: true });
    expect((files[0] as { text: string }).text).toHaveLength(30_000);
    expect(cleanChatFiles("nope")).toEqual([]);
    // At most 6 entries are even looked at, and at most 3 pictures kept.
    expect(cleanChatFiles(Array.from({ length: 9 }, (_, i) => ({ id: String(i), name: `p${i}.png`, kind: "image", dataUrl: png })))).toHaveLength(3);
  });
});
