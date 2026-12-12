import { flatSize, rotate, trimTable, warp, type Quad } from "@/lib/scan/geometry";
import { enhance, type ScanFilter } from "@/lib/scan/enhance";
import { refineStill } from "@/lib/scan/fit";

/* One page, from the kept photo to a finished JPEG: cut out and flattened
 * along its corners, turned, filtered, encoded. Runs in the scan worker
 * (lib/scan/scan.worker.ts), or here on the page where workers can't draw. */
export type RenderJob = { source: ImageBitmap; quad: Quad; turns: number; filter: ScanFilter; maxSide: number; quality: number; /** 0-1, how much shadow to remove (default all). */ shadows?: number };
export type Rendered = { blob: Blob; width: number; height: number };

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
const canvas = (w: number, h: number): AnyCanvas => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const ctx2d = (c: AnyCanvas) => c.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
const toBlob = (c: AnyCanvas, quality: number): Promise<Blob> =>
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

export async function renderPage({ source, quad, turns, filter, maxSide, quality, shadows }: RenderJob): Promise<Rendered> {
  const src = canvas(source.width, source.height);
  const g = ctx2d(src);
  g.drawImage(source, 0, 0);
  const img = g.getImageData(0, 0, source.width, source.height);
  const { w, h } = flatSize(quad, maxSide);
  let page = warp({ data: img.data, width: img.width, height: img.height }, insetBy(quad, w, h), w, h);
  page = trimTable(page);
  page = rotate(page, turns);
  page = enhance(page, filter, { shadows });
  const out = canvas(page.width, page.height);
  ctx2d(out).putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, page.width, page.height), 0, 0);
  return { blob: await toBlob(out, quality), width: page.width, height: page.height };
}

/** The corners made exact on the full photo (lib/scan/fit refineStill). */
export function refinePhoto(source: ImageBitmap, quad: Quad): Quad {
  const c = canvas(source.width, source.height);
  const g = ctx2d(c);
  g.drawImage(source, 0, 0);
  const img = g.getImageData(0, 0, source.width, source.height);
  return refineStill(img.data, img.width, img.height, quad);
}
