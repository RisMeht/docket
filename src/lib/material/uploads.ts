import { MAX_FILE_BYTES, MAX_IMAGES, MAX_UPLOADS, MAX_SOURCE_CHARS, MAX_IMAGE_DATA_URL_CHARS } from "@/lib/material/limits";

/*
 * Files a student attaches in Ask Docket: what's allowed, checked the same
 * way in the browser (before anything is sent) and on the server. They
 * exist only in that conversation: the browser holds the extracted text or
 * the shrunken picture and sends it with each question. Docket never
 * stores them. Client and server safe, pure (tested).
 */

export type UploadKind = "pdf" | "docx" | "pptx" | "text" | "image";

/** A file ready to send with a question. */
export type ChatFile =
  | { id: string; name: string; kind: "text"; text: string; truncated: boolean }
  | { id: string; name: string; kind: "image"; dataUrl: string };

export const UPLOAD_ACCEPT = ".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp,.heic,.heif,application/pdf,image/*,text/plain,text/markdown,text/csv";

export function uploadKind(name: string, type: string): UploadKind | null {
  const e = name.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? "";
  const t = type.toLowerCase();
  if (e === "pdf" || t === "application/pdf") return "pdf";
  if (e === "docx" || t.includes("wordprocessingml")) return "docx";
  if (e === "pptx" || t.includes("presentationml")) return "pptx";
  if (/^(png|jpe?g|gif|webp|heic|heif)$/.test(e) || /^image\/(png|jpe?g|gif|webp|heic|heif)$/.test(t)) return "image";
  if (/^(txt|md|markdown|csv)$/.test(e) || /^text\/(plain|markdown|csv|x-markdown)$/.test(t)) return "text";
  return null;
}

export type UploadCheck = { ok: true; kind: UploadKind } | { ok: false; error: string };

/** Whether one more file can be attached to this conversation. */
export function checkUpload(file: { name: string; size: number; type: string }, current: { count: number; images: number }): UploadCheck {
  const kind = uploadKind(file.name, file.type);
  if (!kind) {
    const old = /\.(doc|ppt|xls|xlsx|pages|key|numbers)$/i.test(file.name);
    return { ok: false, error: old ? `${file.name}: save it as PDF, DOCX or PPTX first.` : `${file.name}: Docket can read PDF, Word (DOCX), PowerPoint (PPTX), text files and pictures.` };
  }
  if (file.size <= 0) return { ok: false, error: `${file.name} is empty.` };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: `${file.name} is over 10 MB.` };
  if (current.count >= MAX_UPLOADS) return { ok: false, error: `You can attach up to ${MAX_UPLOADS} files in one chat.` };
  if (kind === "image" && current.images >= MAX_IMAGES) return { ok: false, error: `You can attach up to ${MAX_IMAGES} pictures in one chat.` };
  return { ok: true, kind };
}

const DATA_URL = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+=*$/;

/** The files a question carries, as the server accepts them: anything
 * malformed or over the limits is dropped, never trusted. */
export function cleanChatFiles(raw: unknown): ChatFile[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatFile[] = [];
  let images = 0;
  for (const f of raw.slice(0, MAX_UPLOADS)) {
    if (!f || typeof f !== "object") continue;
    const { id, name, kind, text, dataUrl, truncated } = f as Record<string, unknown>;
    const safeName = typeof name === "string" ? name.replace(/[\u0000-\u001f]/g, "").slice(0, 120) : "";
    if (!safeName) continue;
    const safeId = typeof id === "string" ? id.slice(0, 40) : safeName;
    if (kind === "text" && typeof text === "string" && text.trim()) {
      out.push({ id: safeId, name: safeName, kind: "text", text: text.slice(0, MAX_SOURCE_CHARS), truncated: truncated === true || text.length > MAX_SOURCE_CHARS });
    } else if (kind === "image" && typeof dataUrl === "string" && dataUrl.length <= MAX_IMAGE_DATA_URL_CHARS && DATA_URL.test(dataUrl) && images < MAX_IMAGES) {
      images++;
      out.push({ id: safeId, name: safeName, kind: "image", dataUrl });
    }
  }
  return out;
}
