import { flatSize, rotate, trimTable, warp, type Pixels, type Quad } from "@/lib/scan/geometry";
import { enhance, type ScanFilter } from "@/lib/scan/enhance";
import { refineStill } from "@/lib/scan/fit";

/* One page, from the kept photo to a finished JPEG: cut out and flattened
 * along its corners, turned, filtered, encoded. Runs in the scan worker
 * (lib/scan/scan.worker.ts), or here on the page where workers can't draw.
 * Canvases are shrunk to nothing after use: iOS counts every canvas's
 * memory until it's collected and kills the page past its limit. */
export type Look = { quad: Quad; turns: number; filter: ScanFilter; /** 0-1, how much shadow to remove (default all). */ shadows?: number };
export type RenderJob = Look & { source: ImageBitmap; maxSide: number; quality: number };
export type Rendered = { blob: Blob; width: number; height: number };

export type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
export const canvas = (w: number, h: number): AnyCanvas => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
export const ctx2d = (c: AnyCanvas) => c.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
/** Lets a canvas's memory go now. */
export const free = (c: AnyCanvas | null | undefined) => { if (c) { c.width = 1; c.height = 1; } };
export const toJpeg = (c: AnyCanvas, quality: number): Promise<Blob> =>
  "convertToBlob" in c
    ? c.convertToBlob({ type: "image/jpeg", quality })
    : new Promise((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", quality));

/** A few pixels inside the outline (0.5% of the page plus 3 px), so the
 * paper's very edge doesn't show; any desk left over is cut by trimTable. */
export function insetBy(quad: Quad, w: number, h: number): Quad {
  const cx = (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4, cy = (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4;
  const r = Math.hypot(w, h) / 2;
  const t = Math.min(0.03, 0.005 + 3 / Math.max(1, r));
  return quad.map((p) => ({ x: p.x + (cx - p.x) * t, y: p.y + (cy - p.y) * t })) as Quad;
}

/** The page's pixels: flattened, trimmed, turned, cleaned. */
export function pagePixels(img: Pixels, { quad, turns, filter, shadows }: Look, maxSide: number): Pixels {
  const { w, h } = flatSize(quad, maxSide);
  let page = warp(img, insetBy(quad, w, h), w, h);
  page = trimTable(page);
  page = rotate(page, turns);
  return enhance(page, filter, { shadows });
}

/** Pixels → JPEG, through `work` (a canvas reused between pages). */
export async function encode(page: Pixels, quality: number, work?: AnyCanvas): Promise<Rendered> {
  const out = work ?? canvas(page.width, page.height);
  out.width = page.width;
  out.height = page.height;
  ctx2d(out).putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, page.width, page.height), 0, 0);
  try {
    return { blob: await toJpeg(out, quality), width: page.width, height: page.height };
  } finally {
    free(out);
  }
}

/** A picture's pixels, read through `work` (reused, then shrunk). */
export function readPixels(src: CanvasImageSource & { width: number; height: number }, w = src.width, h = src.height, work?: AnyCanvas): Pixels {
  const c = work ?? canvas(w, h);
  c.width = w;
  c.height = h;
  const g = ctx2d(c);
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  free(c);
  return { data: img.data, width: w, height: h };
}

/** On the page (no worker): the whole page in one go. */
export async function renderPage({ source, maxSide, quality, ...look }: RenderJob): Promise<Rendered> {
  return encode(pagePixels(readPixels(source), look, maxSide), quality);
}

/** The corners made exact on the full photo (lib/scan/fit refineStill). */
export function refinePixels(img: Pixels, quad: Quad): Quad {
  return refineStill(img.data, img.width, img.height, quad);
}
export const refinePhoto = (source: ImageBitmap, quad: Quad): Quad => refinePixels(readPixels(source), quad);
