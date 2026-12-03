/**
 * Turning Canvas links into Docket. Teachers' pages, announcements, module
 * items, inbox attachments and the assistant all hand us Canvas URLs; this
 * works out what each one points at so Docket can show it itself (file
 * viewer, page viewer, assignment window, Inbox) instead of sending the
 * student off to Canvas.
 */

export type CanvasLink =
  | { type: "file"; fileId: string; courseId?: string }
  | { type: "assignment"; courseId: string; id: string }
  | { type: "page"; courseId: string; slug: string }
  | { type: "topic"; courseId: string; id: string }
  | { type: "moduleItem"; courseId: string; id: string }
  | { type: "course"; courseId: string };

/** What Docket does with a link. */
export type DocketTarget =
  | { kind: "file"; fileId: string; name?: string }
  | { kind: "page"; courseId: string; pageId: string; title: string }
  | { kind: "path"; path: string }
  | { kind: "none" };

/**
 * Recognises a Canvas URL. Relative links ("/courses/12/files/34") count,
 * as do links on the student's own Canvas host; Docket's own pages use
 * cuid ids, never the numeric ids Canvas does, so they never match.
 */
export function parseCanvasLink(href: string, canvasBaseUrl?: string | null, docketOrigin?: string): CanvasLink | null {
  let url: URL;
  try {
    url = new URL(href, docketOrigin ?? canvasBaseUrl ?? "https://canvas.invalid");
  } catch {
    return null;
  }
  const canvasHost = canvasBaseUrl ? safeHost(canvasBaseUrl) : null;
  const sameDocket = docketOrigin ? url.origin === new URL(docketOrigin).origin : false;
  const onCanvas = (canvasHost && url.host === canvasHost) || /(^|\.)instructure\.com$/.test(url.host);
  if (!onCanvas && !sameDocket) return null;

  const p = url.pathname.replace(/\/+$/, "");
  let m: RegExpMatchArray | null;
  // The API form shows up in some HTML ("/api/v1/courses/1/files/2").
  const path = p.replace(/^\/api\/v1(?=\/)/, "");
  if ((m = path.match(/^\/courses\/(\d+)\/files\/(\d+)(?:\/(?:download|preview))?$/))) return { type: "file", courseId: m[1], fileId: m[2] };
  if ((m = path.match(/^\/(?:users\/\d+\/)?files\/(\d+)(?:\/(?:download|preview))?$/))) return { type: "file", fileId: m[1] };
  if ((m = path.match(/^\/courses\/(\d+)\/assignments\/(\d+)$/))) return { type: "assignment", courseId: m[1], id: m[2] };
  if ((m = path.match(/^\/courses\/(\d+)\/pages\/([^/]+)$/))) return { type: "page", courseId: m[1], slug: decodeURIComponent(m[2]) };
  if ((m = path.match(/^\/courses\/(\d+)\/(?:discussion_topics|announcements)\/(\d+)$/))) return { type: "topic", courseId: m[1], id: m[2] };
  if ((m = path.match(/^\/courses\/(\d+)\/modules\/items\/(\d+)$/))) return { type: "moduleItem", courseId: m[1], id: m[2] };
  if ((m = path.match(/^\/courses\/(\d+)(?:\/(?:modules|files|pages|assignments|announcements|discussion_topics|grades|assignments\/syllabus))?$/))) return { type: "course", courseId: m[1] };
  return null;
}

/**
 * Canvas gives some module items (External URL and External Tool links) an
 * API address, "/api/v1/courses/1/module_item_redirect/2", as their
 * html_url. That address needs an API token, so a student who opens it in
 * the browser gets {"status":"unauthenticated"}. The browser form,
 * "/courses/1/modules/items/2", does the same redirect with their Canvas
 * login. Any other link comes back unchanged.
 */
export function browserModuleItemUrl(href: string | null | undefined): string | null {
  if (!href) return null;
  return href.replace(/\/api\/v1\/courses\/(\d+)\/module_item_redirect\/(\d+)/, "/courses/$1/modules/items/$2");
}

function safeHost(base: string): string | null {
  try {
    return new URL(base).host;
  } catch {
    return null;
  }
}
