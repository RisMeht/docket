import { createHash } from "node:crypto";
import type { CanvasConnection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { notecardText } from "@/lib/notecards";
import { safeFetch, MaterialFetchError } from "@/lib/material/safe-fetch";
import { detectKind, extractText, capText, ExtractError, type FileKind } from "@/lib/material/extract";
import { findSources, pickSources, googleExportUrl, type Source, type Skip } from "@/lib/material/sources";
import { GATHER_DEADLINE_MS, MAX_FILE_BYTES, MAX_IMAGES, MAX_IMAGE_BYTES, MIN_IMAGE_BYTES, MAX_SOURCES } from "@/lib/material/limits";
import type { Piece } from "@/lib/material/trim";
import type { MaterialReport, ReadItem } from "@/lib/material/summary-line";

/*
 * Server-only. Reads what an assignment points at (Canvas files, Canvas
 * pages, Google files, web pages) so the AI can work from the real
 * material. The Canvas token is used here and never leaves the server.
 * Nothing read is stored or logged: results live in a small in-memory
 * cache for ten minutes (so Summarize then Make notecards doesn't download
 * twice) and are gone when the server instance is.
 */

export type MaterialImage = { label: string; dataUrl: string };
export type Gathered = { pieces: Piece[]; images: MaterialImage[]; report: MaterialReport };

type ReadOk =
  | { ok: true; piece: Piece; item: ReadItem }
  | { ok: true; image: MaterialImage; item: ReadItem }
  | { ok: false; skip: Skip | null };

const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 40;
const cache = new Map<string, { at: number; value: Gathered }>();

function cached(key: string): Gathered | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}
function remember(key: string, value: Gathered) {
  cache.set(key, { at: Date.now(), value });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
}
/** For tests. */
export function clearMaterialCache() {
  cache.clear();
}

const short = (s: string, n = 30) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** A failure as the few words the student sees. */
export function skipReason(err: unknown, label: string, kind?: FileKind): string {
  const name = short(label);
  if (err instanceof MaterialFetchError) {
    if (err.reason === "too_big") return `${name} (over 10 MB)`;
    if (err.reason === "timeout") return `${name} (took too long)`;
    if (err.reason === "blocked") return `${name} (address not allowed)`;
    if (err.reason === "redirects") return `${name} (too many redirects)`;
    if (err.reason === "http" && (err.status === 401 || err.status === 403)) return `${name} (needs sign-in)`;
    if (err.reason === "http" && err.status === 404) return `${name} (not found)`;
    return `${name} (couldn't load)`;
  }
  if (err instanceof ExtractError) {
    if (err.reason === "empty") return kind === "pdf" ? `${name} (no text, may be a scan)` : `${name} (no text)`;
    if (err.reason === "locked") return `${name} (password-protected)`;
    if (err.reason === "too_big") return `${name} (too big)`;
    if (err.reason === "unsupported") return `${name} (file type not supported)`;
    return `${name} (couldn't read)`;
  }
  return `${name} (couldn't load)`;
}

const KIND_SKIP: Partial<Record<FileKind, string>> = { video: "video", audio: "audio" };

type Ctx = { base: string; token: string | null; signal: AbortSignal; vision: boolean; images: { n: number } };

async function canvasJson<T>(ctx: Ctx, path: string): Promise<T> {
  const res = await safeFetch(`${ctx.base}/api/v1${path}`, { auth: { origin: new URL(ctx.base).origin, value: `Bearer ${ctx.token}` }, accept: "application/json", maxBytes: 2 * 1024 * 1024, signal: ctx.signal });
  return JSON.parse(res.bytes.toString("utf8")) as T;
}

/** Bytes of a downloaded file, then its text (or picture). */
async function readBytes(ctx: Ctx, bytes: Buffer, contentType: string, label: string, pieceKind: Piece["kind"], itemKind: ReadItem["kind"], inline = false): Promise<ReadOk> {
  const kind = detectKind(bytes, contentType, label);
  if (kind === "image") {
    if (!ctx.vision) return { ok: false, skip: inline ? null : { label, reason: "image" } };
    if (inline && bytes.length < MIN_IMAGE_BYTES) return { ok: false, skip: null };
    if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, skip: { label, reason: `${short(label)} (image too big)` } };
    if (ctx.images.n >= MAX_IMAGES) return { ok: false, skip: { label, reason: "image" } };
    ctx.images.n++;
    const mime = contentType.startsWith("image/") ? contentType : bytes[0] === 0x89 ? "image/png" : bytes[0] === 0x47 ? "image/gif" : bytes[0] === 0x52 ? "image/webp" : "image/jpeg";
    return { ok: true, image: { label, dataUrl: `data:${mime};base64,${bytes.toString("base64")}` }, item: { label, kind: itemKind } };
  }
  if (KIND_SKIP[kind]) return { ok: false, skip: { label, reason: KIND_SKIP[kind]! } };
  if (kind === "unsupported") return { ok: false, skip: { label, reason: `${short(label)} (file type not supported)` } };
  try {
    const out = await extractText(kind, bytes);
    const name = pieceKind === "link" && out.title ? out.title.slice(0, 120) : label;
    return { ok: true, piece: { kind: pieceKind, label: name, text: out.text }, item: { label: name, kind: itemKind } };
  } catch (err) {
    return { ok: false, skip: { label, reason: skipReason(err, label, kind) } };
  }
}

async function readSource(ctx: Ctx, s: Source): Promise<ReadOk> {
  try {
    if (s.kind === "canvas-file") {
      if (!ctx.token) return { ok: false, skip: { label: s.label, reason: "Canvas files (connect Canvas with a token)" } };
      type Meta = { display_name?: string; filename?: string; size?: number; "content-type"?: string; url?: string; locked_for_user?: boolean; hidden_for_user?: boolean };
      let meta: Meta;
      try {
        meta = await canvasJson<Meta>(ctx, s.courseId ? `/courses/${s.courseId}/files/${s.fileId}` : `/files/${s.fileId}`);
      } catch (err) {
        // Some schools only answer the course-less form.
        if (!s.courseId || !(err instanceof MaterialFetchError && err.reason === "http")) throw err;
        meta = await canvasJson<Meta>(ctx, `/files/${s.fileId}`);
      }
      const label = (meta.display_name || meta.filename || s.label).slice(0, 120);
      if (meta.locked_for_user || meta.hidden_for_user || !meta.url) return { ok: false, skip: { label, reason: `${short(label)} (locked in Canvas)` } };
      const kind = detectKind(null, meta["content-type"] ?? "", label);
      if (kind === "image" && (!ctx.vision || (s.inline && (meta.size ?? 0) < MIN_IMAGE_BYTES))) return { ok: false, skip: s.inline ? null : { label, reason: "image" } };
      if (KIND_SKIP[kind]) return { ok: false, skip: { label, reason: KIND_SKIP[kind]! } };
      if (kind === "unsupported") return { ok: false, skip: { label, reason: `${short(label)} (file type not supported)` } };
      if ((meta.size ?? 0) > (kind === "image" ? MAX_IMAGE_BYTES : MAX_FILE_BYTES)) return { ok: false, skip: { label, reason: `${short(label)} (over ${kind === "image" ? "3" : "10"} MB)` } };
      const file = await safeFetch(meta.url, { auth: { origin: new URL(ctx.base).origin, value: `Bearer ${ctx.token}` }, maxBytes: kind === "image" ? MAX_IMAGE_BYTES : MAX_FILE_BYTES, signal: ctx.signal });
      return readBytes(ctx, file.bytes, meta["content-type"] || file.contentType, label, "attachment", "file", s.inline);
    }
    if (s.kind === "canvas-page") {
      if (!ctx.token) return { ok: false, skip: { label: s.label, reason: "Canvas pages (connect Canvas with a token)" } };
      const page = await canvasJson<{ title?: string; body?: string | null; locked_for_user?: boolean }>(ctx, `/courses/${s.courseId}/pages/${encodeURIComponent(s.slug)}`);
      const label = (page.title || s.label).slice(0, 120);
      const text = capText(notecardText(page.body)).text;
      if (page.locked_for_user || !text) return { ok: false, skip: { label, reason: `${short(label)} (${page.locked_for_user ? "locked in Canvas" : "empty page"})` } };
      return { ok: true, piece: { kind: "page", label, text }, item: { label, kind: "page" } };
    }
    if (s.kind === "google") {
      const what = s.doc === "presentation" ? "Google Slides" : s.doc === "spreadsheet" ? "Google Sheet" : s.doc === "drive" ? "Drive file" : "Google Doc";
      let res;
      try {
        res = await safeFetch(googleExportUrl(s.doc, s.id), { signal: ctx.signal });
      } catch (err) {
        if (err instanceof MaterialFetchError && err.reason === "http" && [401, 403, 404].includes(err.status ?? 0)) return { ok: false, skip: { label: s.label, reason: `private ${what}` } };
        throw err;
      }
      // Private files land on Google's sign-in page instead of the export.
      const host = new URL(res.url).hostname;
      if (host === "accounts.google.com" || (res.contentType === "text/html" && s.doc !== "drive")) return { ok: false, skip: { label: s.label, reason: `private ${what}` } };
      if (s.doc === "drive" && res.contentType === "text/html") return { ok: false, skip: { label: s.label, reason: "private or large Drive file" } };
      const filename = res.disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1];
      const label = s.label !== "Google Drive file" || !filename ? s.label : decodeURIComponent(filename).slice(0, 120);
      const type = s.doc === "spreadsheet" ? "text/csv" : s.doc === "drive" ? res.contentType : "text/plain";
      return readBytes(ctx, res.bytes, type, s.doc === "drive" ? label : `${label}.txt`, "attachment", "file").then((r) =>
        // The ".txt" only told the reader what it is; show the plain name.
        r.ok && "piece" in r ? { ...r, piece: { ...r.piece, label }, item: { ...r.item, label } } : r);
    }
    // Any other web address: a page (its main text) or a linked file.
    const res = await safeFetch(s.url, { accept: "text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.5", signal: ctx.signal });
    const path = new URL(res.url).pathname;
    const kind = detectKind(res.bytes, res.contentType, path);
    if (kind === "pdf" || kind === "docx" || kind === "pptx") {
      const name = decodeURIComponent(path.split("/").pop() || s.label).slice(0, 120);
      return readBytes(ctx, res.bytes, res.contentType, name, "attachment", "file");
    }
    if (kind === "image") return { ok: false, skip: { label: s.label, reason: "image link" } };
    return readBytes(ctx, res.bytes, res.contentType, s.label, "link", "link");
  } catch (err) {
    return { ok: false, skip: { label: s.label, reason: skipReason(err, s.label) } };
  }
}

export type GatherInput = {
  userId: string;
  assignment: { id: string; canvasId: string; description: string | null; submissionTypes: string; course: { canvasId: string } };
  /** What the window shows (Canvas's live copy can be newer than ours). */
  description?: string | null;
  vision?: boolean;
  /** The connection, when the caller already has it. */
  connection?: CanvasConnection | null;
};

/**
 * Everything the assignment points at, read side by side under one
 * deadline. A source that fails is reported and the rest carry on.
 */
export async function gatherAssignmentMaterial(input: GatherInput): Promise<Gathered> {
  const description = input.description ?? input.assignment.description ?? "";
  const vision = !!input.vision;
  const key = `${input.userId}:${input.assignment.id}:${vision ? 1 : 0}:${createHash("sha256").update(description).digest("hex").slice(0, 16)}`;
  const hit = cached(key);
  if (hit) return hit;

  const connection = input.connection !== undefined ? input.connection : await prisma.canvasConnection.findUnique({ where: { userId: input.userId } });
  const base = connection?.baseUrl ?? null;
  let token: string | null = null;
  if (connection?.encryptedToken) token = await getFreshCanvasToken(connection).catch(() => null);

  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), GATHER_DEADLINE_MS);
  try {
    const found = findSources(description, base);
    const sources: Source[] = [];
    // A graded discussion keeps its files as attachments, not in the text.
    if (token && base) {
      let types: string[] = [];
      try {
        types = JSON.parse(input.assignment.submissionTypes) as string[];
      } catch {
        types = [];
      }
      if (types.includes("discussion_topic")) {
        try {
          const live = await canvasJson<{ discussion_topic?: { attachments?: { id?: number; display_name?: string }[] } }>(
            { base, token, signal: controller.signal, vision, images: { n: 0 } },
            `/courses/${input.assignment.course.canvasId}/assignments/${input.assignment.canvasId}`,
          );
          for (const a of live.discussion_topic?.attachments ?? []) {
            if (a.id) sources.push({ kind: "canvas-file", fileId: String(a.id), courseId: input.assignment.course.canvasId, label: a.display_name ?? "Attachment" });
          }
        } catch {
          // Still read what the description links to.
        }
      }
    }
    const seenFiles = new Set(sources.map((s) => (s.kind === "canvas-file" ? s.fileId : "")));
    sources.push(...found.sources.filter((s) => s.kind !== "canvas-file" || !seenFiles.has(s.fileId)));
    const { picked, skipped: over } = pickSources(sources, MAX_SOURCES);

    const ctx: Ctx = { base: base ?? "https://canvas.invalid", token: base ? token : null, signal: controller.signal, vision, images: { n: 0 } };
    const results = await Promise.all(picked.map((s) => readSource(ctx, s)));

    const pieces: Piece[] = [];
    const images: MaterialImage[] = [];
    const read: ReadItem[] = [];
    const skipped: Skip[] = [...found.skipped];
    for (const r of results) {
      if (r.ok && "piece" in r) {
        pieces.push(r.piece);
        read.push(r.item);
      } else if (r.ok) {
        images.push(r.image);
        read.push(r.item);
      } else if (r.skip) {
        skipped.push(r.skip);
      }
    }
    skipped.push(...over);
    const value: Gathered = { pieces, images, report: { read, skipped } };
    remember(key, value);
    return value;
  } finally {
    clearTimeout(deadline);
  }
}
