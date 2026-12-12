import type { Pixels } from "../../src/lib/scan/geometry";

/*
 * SNAPSHOT of the 3.16 filters (old), kept only for scripts/perf/scan-compare.mts.
 * Page filters, like a scanner app's: the lighting across the page is
 * measured first (the paper's brightness, block by block, smoothed), and
 * each pixel is divided by it, so shadows and a yellow lamp vanish before
 * the look is applied. Pure (plain RGBA arrays), so it runs in the worker
 * and in tests.
 *  - color ("Auto color", the default): what Adobe Scan applies to every
 *    page by default (its Auto-color) and CamScanner's one-tap colour
 *    enhance does. Paper pure white, ink crisp and dark, pen colours and
 *    highlighter kept and a little richer. Checked against a real Adobe
 *    Scan PDF of a graded test (Dec 11).
 *  - bw: strong black and white. White paper, solid ink, smooth edges.
 *  - gray: clean grayscale that keeps pencil and shading.
 *  - original: the flattened photo as taken.
 */
export type ScanFilter = "bw" | "gray" | "color" | "original";
export const DEFAULT_FILTER: ScanFilter = "color";
export const FILTERS: { id: ScanFilter; label: string }[] = [
  { id: "color", label: "Auto color" },
  { id: "bw", label: "B&W" },
  { id: "gray", label: "Grayscale" },
  { id: "original", label: "Original" },
];

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const smooth = (lo: number, hi: number, v: number) => {
  const t = (v - lo) / (hi - lo);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
};

/** Brightness of every pixel (0-255). */
export function luminance(p: Pixels): Float32Array {
  const { data, width: w, height: h } = p;
  const L = new Float32Array(w * h);
  for (let i = 0, o = 0; o < L.length; i += 4, o++) L[o] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return L;
}

/** The paper's brightness under each pixel: the brightest of each small
 * block (ink is darker than paper), spread over neighbours that are mostly
 * ink, smoothed, then stretched back to full size. */
export function paperLight(L: Float32Array, w: number, h: number): Float32Array {
  const b = Math.max(4, Math.round(Math.max(w, h) / 80));
  const gw = Math.ceil(w / b), gh = Math.ceil(h / b);
  let g = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      // The 90th-percentile-ish brightness: the mean of the brighter half's top.
      let max = 0, second = 0;
      const y1 = Math.min(h, (gy + 1) * b), x1 = Math.min(w, (gx + 1) * b);
      for (let y = gy * b; y < y1; y += 2) for (let x = gx * b; x < x1; x += 2) {
        const v = L[y * w + x];
        if (v > max) { second = max; max = v; } else if (v > second) second = v;
      }
      g[gy * gw + gx] = second || max;
    }
  }
  const pass = (src: Float32Array, op: "max" | "mean") => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let acc = op === "max" ? 0 : 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || xx < 0 || yy >= gh || xx >= gw) continue;
        const v = src[yy * gw + xx];
        if (op === "max") acc = Math.max(acc, v); else acc += v;
        n++;
      }
      out[y * gw + x] = op === "max" ? acc : acc / n;
    }
    return out;
  };
  g = pass(g, "max");
  g = pass(pass(pass(g, "mean"), "mean"), "mean");
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / b - 0.5));
    const y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ay = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / b - 0.5));
      const x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), ax = fx - x0;
      const top = g[y0 * gw + x0] + (g[y0 * gw + x1] - g[y0 * gw + x0]) * ax;
      const bot = g[y1 * gw + x0] + (g[y1 * gw + x1] - g[y1 * gw + x0]) * ax;
      out[y * w + x] = Math.max(24, top + (bot - top) * ay);
    }
  }
  return out;
}

/** The page with a filter applied. Returns a new image (or `p` for original). */
export function enhance(p: Pixels, f: ScanFilter): Pixels {
  if (f === "original") return p;
  const { data, width: w, height: h } = p;
  const L = luminance(p);
  const bg = paperLight(L, w, h);
  const out = new Uint8ClampedArray(data.length);
  // Colour: the paper's tint (average of pixels that are clearly paper),
  // so a yellow page or a warm lamp comes out white.
  let wr = 1, wg = 1, wb = 1;
  if (f === "color") {
    let r = 0, g = 0, b = 0, n = 0;
    for (let o = 0, i = 0; o < L.length; o += 7, i += 28) if (L[o] / bg[o] > 0.93) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
    if (n > 50) { const m = (r + g + b) / 3; wr = m / Math.max(1, r); wg = m / Math.max(1, g); wb = m / Math.max(1, b); }
    const s = Math.max(wr, wg, wb) / Math.min(wr, wg, wb);
    if (s > 1.6) wr = wg = wb = 1; // a coloured sheet on purpose: leave it
  }
  for (let o = 0, i = 0; o < L.length; o++, i += 4) {
    const n = L[o] / bg[o]; // 1 = paper, lower = ink
    if (f === "bw") {
      // Strong: paper pure white, anything clearly ink solid black, a short
      // ramp between so letters stay smooth.
      const v = 255 * smooth(0.66, 0.88, n);
      out[i] = out[i + 1] = out[i + 2] = v;
    } else if (f === "gray") {
      const t = Math.min(1, Math.max(0, (n - 0.18) / 0.74));
      const v = 255 * Math.pow(t, 1.25);
      out[i] = out[i + 1] = out[i + 2] = v;
    } else {
      // Auto color: divide out the light, then a contrast curve on brightness
      // (paper to pure white, ink to near black, pencil stays mid-gray) with
      // the colour put back on top, richer, and faded out on the paper so
      // its grain doesn't turn into coloured noise.
      const k = 255 / bg[o];
      const r = data[i] * k * wr, g = data[i + 1] * k * wg, b = data[i + 2] * k * wb;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const x = Math.min(1, l / 255);
      const y = 255 * Math.pow(smooth(0.3, 0.93, x), 1.8);
      const sat = 1.45 * (1 - smooth(0.86, 0.97, x));
      out[i] = clamp255(y + (r - l) * sat); out[i + 1] = clamp255(y + (g - l) * sat); out[i + 2] = clamp255(y + (b - l) * sat);
    }
    out[i + 3] = 255;
  }
  return { data: out, width: w, height: h };
}
