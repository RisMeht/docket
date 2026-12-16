/*
 * Everything the scanner does to pictures, as jobs. They run in the one scan
 * worker (lib/scan/scan.worker.ts), or on the page where workers can't draw.
 * Memory is the point here, not speed: a phone that runs out kills the
 * page. So a page arrives as one JPEG, is decoded once, and at most one
 * page's full pixels are held at a time (plus a ~400 px copy of each page
 * for the look buttons). Every canvas is reused and shrunk after use.
 */
import { createEye } from "@/lib/scan/eye";
import { clampQuad, sane } from "@/lib/scan/fit";
import { insetQuad, type Pixels, type Quad } from "@/lib/scan/geometry";
import { fitScale, SOURCE_QUALITY } from "@/lib/scan/budget";
import { canvas, encode, free, pagePixels, readPixels, refinePixels, type AnyCanvas, type Look, type Rendered } from "@/lib/scan/render";

/** An outline seen in a w×h frame of the same picture. */
export type Hint = { quad: Quad; w: number; h: number };
export type Prepped = { src?: Blob; w: number; h: number; quad: Quad; found: boolean };
const PROXY_SIDE = 400;
const DETECT_SIDE = 1000;

const scaleQuad = (q: Quad, k: number): Quad => q.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad;
const decode = (b: Blob) => createImageBitmap(b, { imageOrientation: "from-image" } as ImageBitmapOptions);

export function createJobs(base: string) {
  const eye = createEye(base);
  let work: AnyCanvas | null = null;
  let det: AnyCanvas | null = null;
  let live: AnyCanvas | null = null;
  let full: { page: number; px: Pixels } | null = null;
  const proxies = new Map<number, { px: Pixels; k: number }>();
  const cv = (c: AnyCanvas | null) => c ?? canvas(1, 1);

  /** A page's full pixels, decoded from its JPEG unless they're the ones held. */
  async function pixelsOf(page: number, src: Blob): Promise<Pixels> {
    if (full?.page === page) return full.px;
    full = null; // let the last page's pixels go before decoding the next
    const bmp = await decode(src);
    try {
      const px = readPixels(bmp, bmp.width, bmp.height, (work = cv(work)));
      full = { page, px };
      if (!proxies.has(page)) proxies.set(page, makeProxy(bmp));
      return px;
    } finally {
      bmp.close();
    }
  }

  function makeProxy(bmp: ImageBitmap): { px: Pixels; k: number } {
    const k = fitScale(bmp.width, bmp.height, PROXY_SIDE);
    return { px: readPixels(bmp, Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)), (work = cv(work))), k };
  }

  return {
    warm: () => eye.warm(),

    /** The live camera's outline from a small frame (≤480 px). */
    async see(frame: ImageBitmap) {
      const c = (live = live ?? canvas(frame.width, frame.height));
      if (c.width !== frame.width || c.height !== frame.height) { c.width = frame.width; c.height = frame.height; }
      (c.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D).drawImage(frame, 0, 0);
      frame.close();
      return eye.see(c, { hint: null, wait: 0 });
    },

    /**
     * A new page, once: decoded, brought inside `side`, kept as one JPEG,
     * its corners found (both detectors on a 1000 px copy, checked against
     * the live outline) and made exact on the full picture.
     */
    async prep(page: number, src: Blob, frameHint: Hint | null, side: number): Promise<Prepped> {
      const bmp = await decode(src);
      let px: Pixels, w: number, h: number, seen: Quad | null = null;
      const k = fitScale(bmp.width, bmp.height, side);
      // The live outline, in this picture's pixels (dropped if the shapes differ).
      const hint = frameHint && Math.abs(frameHint.w / frameHint.h - bmp.width / bmp.height) < 0.02 ? scaleQuad(frameHint.quad, bmp.width / frameHint.w) : null;
      try {
        w = Math.max(1, Math.round(bmp.width * k));
        h = Math.max(1, Math.round(bmp.height * k));
        full = null;
        px = readPixels(bmp, w, h, (work = cv(work)));
        proxies.set(page, makeProxy(bmp));
        // Find the page on a small copy.
        const kd = fitScale(bmp.width, bmp.height, DETECT_SIDE);
        const d = (det = cv(det));
        d.width = Math.max(1, Math.round(bmp.width * kd));
        d.height = Math.max(1, Math.round(bmp.height * kd));
        (d.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D).drawImage(bmp, 0, 0, d.width, d.height);
        try {
          const r = await eye.see(d, { hint: hint ? scaleQuad(hint, kd) : null, wait: 3000 });
          if (r) seen = scaleQuad(r.quad, k / kd);
        } catch {
          seen = null;
        }
        free(d);
      } finally {
        bmp.close();
      }
      full = { page, px };
      const h2 = hint ? scaleQuad(hint, k) : null;
      let quad: Quad, found = true;
      if (seen) quad = clampQuad(seen, w, h);
      else if (h2 && sane(h2, w, h)) quad = clampQuad(h2, w, h);
      else { quad = insetQuad(w, h, 0.02); found = false; }
      // Exact on the full picture, so no sliver of desk shows.
      if (found) { try { quad = refinePixels(px, quad); } catch { /* keep the guess */ } }
      // Re-encode only when it was made smaller or isn't a JPEG already.
      const keep = k === 1 && src.type === "image/jpeg";
      const out = keep ? undefined : (await encode(px, SOURCE_QUALITY, (work = cv(work)))).blob;
      return { src: out, w, h, quad, found };
    },

    /** A page in a look. Small sizes (the look buttons) use the ~400 px copy. */
    async render(page: number, src: Blob, look: Look, maxSide: number, quality: number): Promise<Rendered> {
      if (maxSide <= 200) {
        let p = proxies.get(page);
        if (!p) {
          const bmp = await decode(src);
          try { p = makeProxy(bmp); proxies.set(page, p); } finally { bmp.close(); }
        }
        return encode(pagePixels(p.px, { ...look, quad: scaleQuad(look.quad, p.k) }, maxSide), quality, (work = cv(work)));
      }
      const px = await pixelsOf(page, src);
      return encode(pagePixels(px, look, maxSide), quality, (work = cv(work)));
    },

    /** The corners made exact on a page's full picture. */
    async refine(page: number, src: Blob, quad: Quad): Promise<Quad> {
      return refinePixels(await pixelsOf(page, src), quad);
    },

    forget(page: number) {
      proxies.delete(page);
      if (full?.page === page) full = null;
    },

    reset() {
      proxies.clear();
      full = null;
      free(work); free(det); free(live);
      work = det = live = null;
    },
  };
}
export type Jobs = ReturnType<typeof createJobs>;
