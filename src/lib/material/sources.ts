import { parseCanvasLink } from "@/lib/canvas/links";
import { MAX_SOURCES } from "@/lib/material/limits";

/*
 * Which sources an assignment points at: Canvas files (links and inline
 * pictures in the description, and a discussion's attachments), Canvas
 * pages, Google Docs/Slides/Drive links and other web pages. Pure, so it's
 * unit-tested; reading them is gather.ts.
 */

export type Source =
  | { kind: "canvas-file"; fileId: string; courseId?: string; label: string; inline?: boolean }
  | { kind: "canvas-page"; courseId: string; slug: string; label: string }
  | { kind: "google"; doc: "document" | "presentation" | "spreadsheet" | "drive"; id: string; url: string; label: string }
  | { kind: "web"; url: string; label: string };

export type Skip = { label: string; reason: string };

const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|loom\.com|edpuzzle\.com|kaltura\.com|wistia\.com|ted\.com|screencast\.com|flipgrid\.com|panopto\.com|vidgrid\.com|tiktok\.com)$/i;
const SKIP_SCHEMES = /^(mailto|tel|javascript|data|sms|ftp|file):/i;

const decodeEntities = (s: string) =>
  s.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&nbsp;/gi, " ");

const stripTags = (s: string) => decodeEntities(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? "") : null;
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** A Google Docs, Slides, Sheets or Drive file id from its link. */
export function googleDoc(url: string): { doc: "document" | "presentation" | "spreadsheet" | "drive"; id: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname === "docs.google.com") {
    const m = u.pathname.match(/^\/(document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/([\w-]{10,})/);
    if (m) return { doc: m[1] === "spreadsheets" ? "spreadsheet" : (m[1] as "document" | "presentation"), id: m[2] };
  }
  if (u.hostname === "drive.google.com") {
    const m = u.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/);
    if (m) return { doc: "drive", id: m[1] };
    const id = u.searchParams.get("id");
    if ((u.pathname === "/open" || u.pathname === "/uc") && id && /^[\w-]{10,}$/.test(id)) return { doc: "drive", id };
  }
  return null;
}

/** The public plain-text export of a Google file. Private ones redirect
 * to a sign-in page, which gather.ts reports as "private Google Doc". */
export function googleExportUrl(doc: "document" | "presentation" | "spreadsheet" | "drive", id: string): string {
  switch (doc) {
    case "document": return `https://docs.google.com/document/d/${id}/export?format=txt`;
    case "presentation": return `https://docs.google.com/presentation/d/${id}/export/txt`;
    case "spreadsheet": return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
    case "drive": return `https://drive.google.com/uc?export=download&id=${id}`;
  }
}

const GOOGLE_LABEL = { document: "Google Doc", presentation: "Google Slides", spreadsheet: "Google Sheet", drive: "Google Drive file" } as const;

/**
 * Every source a description's HTML points at, in reading order, with the
 * ones Docket can't read (videos) listed apart. Canvas navigation links
 * (a class's home, its modules) aren't material and are left out quietly.
 */
export function findSources(html: string | null | undefined, canvasBaseUrl?: string | null): { sources: Source[]; skipped: Skip[] } {
  const sources: Source[] = [];
  const skipped: Skip[] = [];
  const seen = new Set<string>();
  const add = (key: string, s: Source) => {
    if (seen.has(key)) return;
    seen.add(key);
    sources.push(s);
  };
  const skip = (key: string, s: Skip) => {
    if (seen.has(key)) return;
    seen.add(key);
    skipped.push(s);
  };
  const text = html ?? "";

  const handle = (rawHref: string, label: string, inline: boolean) => {
    const href = rawHref.trim();
    if (!href || href.startsWith("#") || SKIP_SCHEMES.test(href)) return;
    const canvas = parseCanvasLink(href, canvasBaseUrl ?? undefined);
    if (canvas) {
      if (canvas.type === "file") add(`file:${canvas.fileId}`, { kind: "canvas-file", fileId: canvas.fileId, courseId: canvas.courseId, label: label || "Canvas file", inline });
      else if (canvas.type === "page") add(`page:${canvas.courseId}:${canvas.slug}`, { kind: "canvas-page", courseId: canvas.courseId, slug: canvas.slug, label: label || canvas.slug.replace(/-/g, " ") });
      return;
    }
    if (inline) return; // pictures from other sites are decoration
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return; // relative links that aren't Canvas mean nothing here
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    url.hash = "";
    const key = url.toString();
    if (VIDEO_HOSTS.test(url.hostname)) return skip(key, { label: label || host(key), reason: "video" });
    const g = googleDoc(key);
    if (g) return add(`g:${g.id}`, { kind: "google", doc: g.doc, id: g.id, url: key, label: label && !/^https?:/i.test(label) ? label : GOOGLE_LABEL[g.doc] });
    add(key, { kind: "web", url: key, label: label && !/^https?:/i.test(label) ? label : host(key) });
  };

  // Links, with their text as the label (Canvas file links carry the file name).
  for (const m of text.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attr(m[1], "href") ?? "";
    const api = attr(m[1], "data-api-endpoint");
    const label = (attr(m[1], "title") ?? stripTags(m[2])).slice(0, 120);
    handle(api && /\/files\/\d+/.test(api) ? api : href, label, false);
  }
  // Inline pictures and embedded players.
  for (const m of text.matchAll(/<(img|iframe|video|source|embed)\b([^>]*)>/gi)) {
    const tag = m[1].toLowerCase();
    const src = attr(m[2], "src") ?? attr(m[2], "data-src") ?? "";
    if (tag === "img") handle(src, (attr(m[2], "alt") ?? "").slice(0, 120), true);
    else if (src && !SKIP_SCHEMES.test(src)) {
      const isCanvasMedia = /media_objects|media_attachments|kaltura|\/media\//i.test(src);
      if (isCanvasMedia || tag !== "iframe" || VIDEO_HOSTS.test(host(src))) skip(`media:${src}`, { label: (attr(m[2], "title") ?? "").slice(0, 120) || "embedded video", reason: "video" });
      else handle(src, (attr(m[2], "title") ?? "").slice(0, 120), false);
    }
  }
  // Bare addresses typed into the text (not already inside a tag).
  for (const m of stripTags(text.replace(/<a\b[\s\S]*?<\/a>/gi, " ")).matchAll(/\bhttps?:\/\/[^\s<>"')\]]+/gi)) {
    handle(m[0].replace(/[.,;:!?]+$/, ""), "", false);
  }
  return { sources, skipped };
}

/** Reading order and the cap: Canvas files first (the handout is usually
 * there), then Google files, Canvas pages, and other links last. Linked
 * files beat inline pictures. What doesn't fit is reported, not dropped
 * silently. */
export function pickSources(sources: Source[], max = MAX_SOURCES): { picked: Source[]; skipped: Skip[] } {
  const rank = (s: Source) =>
    s.kind === "canvas-file" ? (s.inline ? 3 : 0) : s.kind === "google" ? 1 : s.kind === "canvas-page" ? 2 : 4;
  const ordered = sources.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
  const picked = ordered.slice(0, max);
  const rest = ordered.slice(max);
  return { picked, skipped: rest.length ? [{ label: `${rest.length} more ${rest.length === 1 ? "source" : "sources"}`, reason: `limit of ${max}` }] : [] };
}
