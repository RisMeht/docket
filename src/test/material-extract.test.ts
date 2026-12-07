import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";
import { capText, detectKind, extractDocx, extractHtml, extractPdf, extractPlain, extractPptx, slideText, ExtractError } from "@/lib/material/extract";

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, "fixtures/material", name)));

describe("extractors", () => {
  it("reads a PDF", async () => {
    const out = await extractPdf(fixture("lab-handout.pdf"));
    expect(out.text).toContain("Density Lab Handout");
    expect(out.text).toContain("d = m / V");
    expect(out.pages).toBe(1);
  });
  it("says a PDF with no text may be a scan", async () => {
    await expect(extractPdf(fixture("blank.pdf"))).rejects.toMatchObject({ reason: "empty" });
  });
  it("refuses a broken PDF without crashing", async () => {
    await expect(extractPdf(new TextEncoder().encode("%PDF-1.4 nonsense"))).rejects.toBeInstanceOf(ExtractError);
  });
  it("reads a Word document", async () => {
    const out = await extractDocx(fixture("reading-guide.docx"));
    expect(out.text).toContain("Photosynthesis Reading Guide");
    expect(out.text).toContain("light energy & converts");
  });
  it("reads PowerPoint slides in order, with speaker notes", async () => {
    const out = await extractPptx(fixture("unit3-slides.pptx"));
    expect(out.slides).toBe(3);
    expect(out.text.indexOf("Slide 1:")).toBeLessThan(out.text.indexOf("Slide 2:"));
    expect(out.text.indexOf("Slide 2:")).toBeLessThan(out.text.indexOf("Slide 10:"));
    expect(out.text).toContain("The mitochondria makes ATP");
    expect(out.text).toContain("<from low to high solute>");
    expect(out.text).toContain("Speaker notes: Remind them: osmosis is passive transport");
  });
  it("refuses an Office file that unpacks to far too much (zip bomb)", async () => {
    const bomb = zipSync({ "ppt/slides/slide1.xml": new Uint8Array(61 * 1024 * 1024) });
    await expect(extractPptx(bomb)).rejects.toMatchObject({ reason: "too_big" });
    await expect(extractDocx(zipSync({ "word/document.xml": new Uint8Array(61 * 1024 * 1024) }))).rejects.toMatchObject({ reason: "too_big" });
  });
  it("reads text files and refuses binary posing as text", () => {
    expect(extractPlain(fixture("notes.txt")).text).toContain("v = d / t");
    expect(() => extractPlain(new Uint8Array(400).fill(1))).toThrow(ExtractError);
  });
  it("reads a web page's main text and title, without scripts or navigation", async () => {
    const out = await extractHtml(new TextDecoder().decode(fixture("article.html")));
    expect(out.title).toBe("Cell Respiration Explained");
    expect(out.text).toContain("Krebs cycle");
    expect(out.text).not.toContain("ignore me");
    expect(out.text).not.toContain("Copyright footer");
  });
  it("falls back to the page text for short pages", async () => {
    const out = await extractHtml("<html><head><title>Tiny</title></head><body><p>Bring a calculator to the quiz on Friday.</p></body></html>");
    expect(out.text).toContain("calculator");
  });
});

describe("limits", () => {
  it("caps text per source at a sentence near the limit", () => {
    const long = Array.from({ length: 2000 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
    const out = capText(long, 30_000);
    expect(out.truncated).toBe(true);
    expect(out.text.length).toBeLessThanOrEqual(30_000);
    expect(out.text.endsWith(".")).toBe(true);
    expect(capText("short", 30_000)).toEqual({ text: "short", truncated: false });
  });
  it("stops PDF reading at the character cap", async () => {
    const out = await extractPdf(fixture("lab-handout.pdf"), 30);
    expect(out.text.length).toBeLessThanOrEqual(30);
    expect(out.truncated).toBe(true);
  });
});

describe("detectKind", () => {
  it("trusts the bytes over the name", () => {
    expect(detectKind(fixture("lab-handout.pdf"), "application/octet-stream", "x.bin")).toBe("pdf");
    expect(detectKind(fixture("reading-guide.docx"), "", "guide.docx")).toBe("docx");
    expect(detectKind(fixture("unit3-slides.pptx"), "", "slides.pptx")).toBe("pptx");
    expect(detectKind(new TextEncoder().encode("<html></html>"), "text/html", "fake.pdf")).toBe("html");
    expect(detectKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]), "", "a")).toBe("image");
  });
  it("names what it can't read", () => {
    expect(detectKind(null, "video/mp4", "lecture.mp4")).toBe("video");
    expect(detectKind(null, "audio/mpeg", "a.mp3")).toBe("audio");
    expect(detectKind(null, "application/msword", "old.doc")).toBe("unsupported");
    expect(detectKind(null, "text/markdown", "notes.md")).toBe("text");
  });
  it("pulls paragraphs out of slide XML", () => {
    expect(slideText('<a:p><a:r><a:t>Hello </a:t></a:r><a:r><a:t>world</a:t></a:r></a:p><a:p><a:r><a:t>F = m &#215; a</a:t></a:r></a:p>')).toBe("Hello world\nF = m × a");
  });
});
