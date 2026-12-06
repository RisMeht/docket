"use client";

import { checkUpload, type ChatFile } from "@/lib/material/uploads";
import { MAX_SOURCE_CHARS, MAX_UPLOAD_BODY_BYTES, MAX_IMAGE_DATA_URL_CHARS } from "@/lib/material/limits";

/*
 * Getting a file a student attached in Ask Docket ready to send. Vercel
 * refuses request bodies over 4.5 MB, so up to the 10 MB limit:
 *  - pictures are shrunk here (longest side 1568 px, JPEG)
 *  - text files are read here
 *  - Word and PowerPoint files lose their pictures here (only the text
 *    parts of the zip are kept), then the server reads the text
 *  - PDFs up to 4 MB are read by the server; bigger ones are read here
 *    with pdf.js (already used by Docket's PDF viewer)
 * Libraries load only when a file is attached.
 */

const newId = () => Math.random().toString(36).slice(2, 10);

function cap(text: string): { text: string; truncated: boolean } {
  const clean = text.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return clean.length > MAX_SOURCE_CHARS ? { text: clean.slice(0, MAX_SOURCE_CHARS), truncated: true } : { text: clean, truncated: false };
}

async function shrinkPicture(file: File): Promise<string> {
  let blob: Blob = file;
  if (/\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)) {
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.88 });
    blob = Array.isArray(out) ? out[0] : out;
  }
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_IMAGE_DATA_URL_CHARS) return url;
  }
  throw new Error(`${file.name} is too detailed to send. Try a smaller picture.`);
}

/** A DOCX or PPTX without its pictures and media: the text survives. */
async function slimOffice(file: File): Promise<Blob> {
  const { unzipSync, zipSync } = await import("fflate");
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => /\.(xml|rels)$/i.test(f.name) && !/\/media\//i.test(f.name),
  });
  return new Blob([zipSync(entries, { level: 6 }) as BlobPart], { type: file.type || "application/octet-stream" });
}

async function pdfInBrowser(file: File): Promise<{ text: string; truncated: boolean }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    let text = "";
    for (let i = 1; i <= Math.min(doc.numPages, 150) && text.length < MAX_SOURCE_CHARS; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      text += content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join("") + "\n\n";
    }
    if (text.replace(/\s/g, "").length < 20) throw new Error(`${file.name} has no text Docket can read (it may be a scan). Try a photo of the page instead.`);
    return cap(text);
  } finally {
    void doc.destroy();
  }
}

async function readOnServer(blob: Blob, name: string): Promise<{ text: string; truncated: boolean }> {
  if (blob.size > MAX_UPLOAD_BODY_BYTES) throw new Error(`${name} is too big to read. Try a smaller copy or a PDF.`);
  const form = new FormData();
  form.append("file", blob, name);
  form.append("name", name);
  const res = await fetch("/api/ai/attachments", { method: "POST", body: form });
  const data = (await res.json().catch(() => ({}))) as { text?: string; truncated?: boolean; error?: string };
  if (!res.ok || typeof data.text !== "string") throw new Error(data.error ?? `Docket couldn't read ${name}.`);
  return { text: data.text, truncated: !!data.truncated };
}

/** Reads or shrinks one attached file. Throws a message to show. */
export async function prepareChatFile(file: File, current: { count: number; images: number }): Promise<ChatFile> {
  const check = checkUpload({ name: file.name, size: file.size, type: file.type }, current);
  if (!check.ok) throw new Error(check.error);
  const id = newId();
  const name = file.name.slice(0, 120);
  switch (check.kind) {
    case "image":
      return { id, name, kind: "image", dataUrl: await shrinkPicture(file) };
    case "text": {
      const out = cap(await file.text());
      if (!out.text) throw new Error(`${name} is empty.`);
      return { id, name, kind: "text", ...out };
    }
    case "pdf":
      return { id, name, kind: "text", ...(file.size > MAX_UPLOAD_BODY_BYTES ? await pdfInBrowser(file) : await readOnServer(file, name)) };
    case "docx":
    case "pptx":
      return { id, name, kind: "text", ...(await readOnServer(file.size > MAX_UPLOAD_BODY_BYTES ? await slimOffice(file) : file, name)) };
  }
}
