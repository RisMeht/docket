"use client";

import { useMemo, useSyncExternalStore, type HTMLAttributes } from "react";
import { sanitizeCanvasHtml } from "@/lib/sanitize";

const noSubscribe = () => () => {};

/**
 * Teacher-written HTML from Canvas, cleaned. Cleaning needs the browser's
 * DOM, so the server and the first (hydrating) render leave it empty and the
 * browser fills it in right after. Sanitizing on the server crashed whole
 * pages (Inbox, Dec 2026) into the "can't reach its data" screen.
 */
export function CanvasHtml({ html, as: Tag = "div", ...rest }: { html: string | null | undefined; as?: "div" | "span" } & Omit<HTMLAttributes<HTMLElement>, "dangerouslySetInnerHTML" | "children">) {
  const browser = useSyncExternalStore(noSubscribe, () => true, () => false);
  const clean = useMemo(() => (browser ? sanitizeCanvasHtml(html) : ""), [browser, html]);
  // data-canvas-html: its pictures open full screen (components/image-viewer).
  return <Tag data-canvas-html="" {...rest} dangerouslySetInnerHTML={{ __html: clean }} />;
}
