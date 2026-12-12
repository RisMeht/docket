"use client";

import DOMPurify from "dompurify";

let hookInstalled = false;
function ensureLinkSafetyHook() {
  if (hookInstalled || typeof DOMPurify.addHook !== "function") return;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
  hookInstalled = true;
}

/** Sanitizes instructor-authored HTML from Canvas before it's ever rendered. */
export function sanitizeCanvasHtml(html: string | null | undefined): string {
  if (!html) return "";
  // No DOM (server render): nothing, never a crash. Show Canvas HTML with
  // <CanvasHtml>, which fills it in once the page is in the browser.
  if (typeof window === "undefined" || !DOMPurify.isSupported) return "";
  ensureLinkSafetyHook();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
      "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre",
      "span", "div", "table", "thead", "tbody", "tr", "td", "th", "hr", "img",
    ],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "target", "rel", "class"],
    ALLOW_DATA_ATTR: false,
  });
}
