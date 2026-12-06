import { unzipSync, strFromU8 } from "fflate";
import { MAX_PDF_PAGES, MAX_SOURCE_CHARS, MAX_UNZIPPED_BYTES } from "@/lib/material/limits";

/*
 * Server-only. Turns a file's bytes into plain text for the AI. Each
 * extractor stops at MAX_SOURCE_CHARS. Libraries load on first use so a
 * route that never reads a PDF doesn't pay for pdf.js.
 *   PDF   unpdf (pdf.js built for servers)
 *   DOCX  mammoth (raw text)
 *   PPTX  fflate (unzip) + the slide XML's text runs
 *   HTML  @mozilla/readability on linkedom (the page's main text)
 */

export type FileKind = "pdf" | "docx" | "pptx" | "text" | "html" | "image" | "video" | "audio" | "unsupported";

export class ExtractError extends Error {
  constructor(public reason: "empty" | "locked" | "corrupt" | "too_big" | "unsupported", message?: string) {
    super(message ?? reason);
    this.name = "ExtractError";
  }
}

const ext = (name: string) => (name.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? "");

/** What a file is, from its bytes first (a .pdf that's really HTML is
 * HTML), then its type and name. */
export function detectKind(bytes: Uint8Array | null, contentType: string, name: string): FileKind {
  const type = contentType.toLowerCase().split(";")[0].trim();
  const e = ext(name);
  if (bytes && bytes.length >= 4) {
    const head = String.fromCharCode(...bytes.subarray(0, 5));
    if (head.startsWith("%PDF")) return "pdf";
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      if (e === "pptx" || type.includes("presentationml")) return "pptx";
      if (e === "docx" || type.includes("wordprocessingml")) return "docx";
      return "unsupported";
    }
    // A web page served under a file's name (a sign-in page, an error page).
    if (/^\s*(<!doctype html|<html|<head|<body)/i.test(new TextDecoder().decode(bytes.subarray(0, 256)))) return "html";
    if ((bytes[0] === 0xff && bytes[1] === 0xd8) || (bytes[0] === 0x89 && head.slice(1, 4) === "PNG") || head.startsWith("GIF8") || (head.startsWith("RIFF") && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP")) return "image";
  }
  if (type === "application/pdf" || e === "pdf") return "pdf";
  if (type.includes("wordprocessingml") || e === "docx") return "docx";
  if (type.includes("presentationml") || e === "pptx") return "pptx";
  if (/^image\/(png|jpe?g|gif|webp)$/.test(type) || /^(png|jpe?g|gif|webp)$/.test(e)) return "image";
  if (type.startsWith("video/") || /^(mp4|mov|m4v|webm|avi|mkv)$/.test(e)) return "video";
  if (type.startsWith("audio/") || /^(mp3|m4a|wav|aac|ogg)$/.test(e)) return "audio";
  if (type === "text/html" || type === "application/xhtml+xml" || e === "html" || e === "htm") return "html";
  if (/^text\/(plain|markdown|csv|x-markdown)$/.test(type) || /^(txt|md|markdown|csv|text)$/.test(e)) return "text";
  return "unsupported";
}

/** Text cut to the cap at a sentence or line break near the end. */
export function capText(text: string, max = MAX_SOURCE_CHARS): { text: string; truncated: boolean } {
  const clean = text.replace(/\r\n?/g, "\n").replace(/[ \t\f\v]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length <= max) return { text: clean, truncated: false };
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
  return { text: (end > max * 0.85 ? cut.slice(0, end + 1) : cut).trim(), truncated: true };
}

export async function extractPdf(bytes: Uint8Array, max = MAX_SOURCE_CHARS): Promise<{ text: string; truncated: boolean; pages: number }> {
  const { getDocumentProxy } = await import("unpdf");
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    // A copy: pdf.js takes ownership of (detaches) the buffer it's given.
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch (err) {
    const name = (err as { name?: string })?.name ?? "";
    throw new ExtractError(name === "PasswordException" ? "locked" : "corrupt");
  }
  try {
    const parts: string[] = [];
    let length = 0;
    const pages = Math.min(pdf.numPages, MAX_PDF_PAGES);
    for (let i = 1; i <= pages && length < max; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let line = "";
      for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
        if (typeof item.str !== "string") continue;
        line += item.str + (item.hasEOL ? "\n" : "");
      }
      parts.push(line);
      length += line.length;
    }
    const joined = parts.join("\n\n");
    if (joined.replace(/\s/g, "").length < 20) throw new ExtractError("empty", "No text in this PDF (it may be a scan)");
    return { ...capText(joined, max), pages: pdf.numPages };
  } finally {
    void (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.().catch(() => {});
  }
}

/** Unzips only the entries `want` picks, refusing archives that claim to
 * unpack to more than MAX_UNZIPPED_BYTES (zip bombs). */
function unzipSome(bytes: Uint8Array, want: (name: string) => boolean): Record<string, Uint8Array> {
  let claimed = 0;
  try {
    return unzipSync(bytes, {
      filter: (file) => {
        if (!want(file.name)) return false;
        claimed += file.originalSize;
        if (claimed > MAX_UNZIPPED_BYTES || file.originalSize > MAX_UNZIPPED_BYTES) throw new ExtractError("too_big", "This file unpacks to too much data");
        return true;
      },
    });
  } catch (err) {
    if (err instanceof ExtractError) throw err;
    throw new ExtractError("corrupt");
  }
}

export async function extractDocx(bytes: Uint8Array, max = MAX_SOURCE_CHARS): Promise<{ text: string; truncated: boolean }> {
  // Checked first: mammoth would unzip everything, pictures included.
  const parts = unzipSome(bytes, (n) => n === "word/document.xml");
  if (!parts["word/document.xml"]) throw new ExtractError("corrupt");
  const mammoth = await import("mammoth");
  let value: string;
  try {
    ({ value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) }));
  } catch {
    throw new ExtractError("corrupt");
  }
  if (!value.trim()) throw new ExtractError("empty");
  return capText(value, max);
}

const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    }
    return XML_ENTITIES[code.toLowerCase()] ?? "";
  });
}

/** The text of one slide's XML: each paragraph (<a:p>) on its own line. */
export function slideText(xml: string): string {
  return xml
    .split(/<\/a:p>/)
    .map((p) => [...p.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(""))
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

export async function extractPptx(bytes: Uint8Array, max = MAX_SOURCE_CHARS): Promise<{ text: string; truncated: boolean; slides: number }> {
  const files = unzipSome(bytes, (n) => /^ppt\/(slides|notesSlides)\/(slide|notesSlide)\d+\.xml$/.test(n));
  const num = (n: string) => Number(n.match(/(\d+)\.xml$/)?.[1] ?? 0);
  const slides = Object.keys(files).filter((n) => n.startsWith("ppt/slides/")).sort((a, b) => num(a) - num(b));
  if (!slides.length) throw new ExtractError("corrupt");
  const out: string[] = [];
  for (const name of slides) {
    const n = num(name);
    const text = slideText(strFromU8(files[name]));
    const notesXml = files[`ppt/notesSlides/notesSlide${n}.xml`];
    // Speaker notes repeat the slide number as a text run; drop bare numbers.
    const notes = notesXml ? slideText(strFromU8(notesXml)).split("\n").filter((l) => !/^\d+$/.test(l)).join("\n") : "";
    if (text || notes) out.push(`Slide ${n}:\n${text}${notes ? `\nSpeaker notes: ${notes}` : ""}`);
  }
  const joined = out.join("\n\n");
  if (!joined.trim()) throw new ExtractError("empty");
  return { ...capText(joined, max), slides: slides.length };
}

export function extractPlain(bytes: Uint8Array, max = MAX_SOURCE_CHARS): { text: string; truncated: boolean } {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/^﻿/, "");
  // Binary dressed up as text: lots of replacement or control characters.
  const junk = (text.slice(0, 4000).match(/[�\u0000-\u0008\u000E-\u001F]/g) ?? []).length;
  if (junk > 40) throw new ExtractError("unsupported");
  if (!text.trim()) throw new ExtractError("empty");
  return capText(text, max);
}

/** The main readable text of a web page (Readability), with the page's
 * title. Falls back to the whole body's text when Readability finds no
 * article (short pages, odd layouts). */
export async function extractHtml(html: string, max = MAX_SOURCE_CHARS): Promise<{ text: string; truncated: boolean; title: string | null }> {
  const [{ parseHTML }, { Readability }] = await Promise.all([import("linkedom"), import("@mozilla/readability")]);
  // Scripts and styles never count as text, and linkedom never runs them.
  const { document } = parseHTML(html.replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " "));
  const title = (document.querySelector("title")?.textContent ?? "").trim() || null;
  // Read before Readability, which rearranges the document as it works.
  const bodyText = document.body?.textContent ?? "";
  let text = "";
  let articleTitle: string | null = null;
  try {
    const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
    text = article?.textContent ?? "";
    articleTitle = article?.title?.trim() || null;
  } catch {
    text = "";
  }
  if (text.trim().length < 80) text = bodyText;
  if (!text.trim()) throw new ExtractError("empty");
  return { ...capText(text, max), title: articleTitle ?? title };
}

/** Reads any supported file. Images, audio and video aren't text: the
 * caller decides what to do with those. */
export async function extractText(kind: FileKind, bytes: Uint8Array, max = MAX_SOURCE_CHARS): Promise<{ text: string; truncated: boolean; title?: string | null }> {
  switch (kind) {
    case "pdf": return extractPdf(bytes, max);
    case "docx": return extractDocx(bytes, max);
    case "pptx": return extractPptx(bytes, max);
    case "text": return extractPlain(bytes, max);
    case "html": return extractHtml(new TextDecoder().decode(bytes), max);
    default: throw new ExtractError("unsupported");
  }
}
