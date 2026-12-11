/** Pure helpers for scanned files (no browser APIs, tested). */

export const MAX_SCAN_PDF = 10 * 1024 * 1024;

/** "<assignment> - scan.pdf", safe for every file system. */
export function scanFileName(assignment: string): string {
  const base = assignment.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Homework";
  return `${base} - scan.pdf`;
}

/** What the student typed in the rename box, as a file name ending in .pdf. */
export function withPdf(name: string, fallback: string): string {
  const base = (name.trim() || fallback).replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").replace(/\.pdf$/i, "").trim().slice(0, 120);
  return `${base || "Homework - scan"}.pdf`;
}

/** The next try when a PDF came out too big: smaller pages, lower quality. */
export function shrinkStep(step: { side: number; quality: number }): { side: number; quality: number } {
  return { side: Math.round(step.side * 0.75), quality: Math.max(0.5, Math.round((step.quality - 0.1) * 100) / 100) };
}

/** iPhone / iPad (iPadOS reports itself as a Mac with touch). */
export function isAppleTouch(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}

