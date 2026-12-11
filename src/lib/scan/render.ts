import { flatSize, rotate, warp, type Quad } from "@/lib/scan/geometry";
import { enhance, type ScanFilter } from "@/lib/scan/enhance";

/* One page, from the kept photo to a finished JPEG: cut out and flattened
 * along its corners, turned, filtered, encoded. Runs in the scan worker
 * (lib/scan/scan.worker.ts), or here on the page where workers can't draw. */
export type RenderJob = { source: ImageBitmap; quad: Quad; turns: number; filter: ScanFilter; maxSide: number; quality: number };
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

export async function renderPage({ source, quad, turns, filter, maxSide, quality }: RenderJob): Promise<Rendered> {
  const src = canvas(source.width, source.height);
  const g = ctx2d(src);
  g.drawImage(source, 0, 0);
  const img = g.getImageData(0, 0, source.width, source.height);
  const { w, h } = flatSize(quad, maxSide);
  let page = warp({ data: img.data, width: img.width, height: img.height }, quad, w, h);
  page = rotate(page, turns);
  page = enhance(page, filter);
  const out = canvas(page.width, page.height);
  ctx2d(out).putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, page.width, page.height), 0, 0);
  return { blob: await toBlob(out, quality), width: page.width, height: page.height };
}
