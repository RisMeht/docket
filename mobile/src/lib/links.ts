import { router } from "expo-router";
import { api } from "./api";
import { openLink } from "../components/rich-text";

type Target =
  | { kind: "file"; fileId: string; name?: string }
  | { kind: "page"; courseId: string; pageId: string; title: string }
  | { kind: "path"; path: string }
  | { kind: "none" };

/** Opens a Canvas file in the in-app viewer: the server hands back a link
 * Canvas has already signed, so it opens without a Canvas sign-in. */
export async function openCanvasFile(fileId: string) {
  try {
    const info = await api<{
      viewUrl: string | null;
      fallbackUrl: string | null;
    }>(`/api/files/${fileId}?mode=info`);
    const url = info.viewUrl ?? info.fallbackUrl;
    if (url) return openLink(url);
  } catch {}
}

/**
 * A link in a teacher's text, opened the way the website opens it: links to
 * Canvas assignments, announcements, classes, pages and files open Docket's
 * own screen for them; anything else opens in the in-app browser.
 */
export async function openTeacherLink(url: string) {
  if (!/^https?:|^\//i.test(url) || /^mailto:|^tel:/i.test(url))
    return openLink(url);
  let target: Target = { kind: "none" };
  try {
    target = await api<Target>("/api/canvas/resolve", {
      method: "POST",
      json: { href: url },
    });
  } catch {}
  if (target.kind === "file") return openCanvasFile(target.fileId);
  if (target.kind === "page")
    return router.push({
      pathname: "/classes/page",
      params: {
        courseId: target.courseId,
        pageId: target.pageId,
        title: target.title,
      },
    });
  if (target.kind === "path") {
    const p = target.path;
    const assignment = p.match(/[?&]assignment=([^&]+)/)?.[1];
    if (assignment)
      return router.push({
        pathname: "/assignment/[id]",
        params: { id: assignment },
      });
    const item = p.match(/^\/inbox\?item=([^&]+)/)?.[1];
    if (item)
      return router.push({ pathname: "/update/[id]", params: { id: item } });
    const course = p.match(/^\/courses\/([^/?]+)$/)?.[1];
    if (course)
      return router.push({ pathname: "/classes/[id]", params: { id: course } });
  }
  return openLink(url);
}
