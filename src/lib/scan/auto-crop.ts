import type { Pixels, Quad } from "@/lib/scan/geometry";

/* Finds the sheet of paper in a photo, with no library: paper is the
   largest bright region. Downscale, threshold by Otsu, take the largest
   connected bright blob, and read its four corners off the diagonals
   (top-left has the smallest x+y, and so on). Works for a light page on a
   darker surface, which is how ML Kit and Apple ask you to shoot too.
   Returns null when it isn't sure (then the whole photo is used). */

const MAX_SIDE = 320;

function luminance(p: Pixels, scale: number): { g: Uint8Array; w: number; h: number } {
  const w = Math.max(1, Math.round(p.width * scale));
  const h = Math.max(1, Math.round(p.height * scale));
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(p.height - 1, Math.floor(y / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(p.width - 1, Math.floor(x / scale));
      const i = (sy * p.width + sx) * 4;
      g[y * w + x] = (p.data[i] * 299 + p.data[i + 1] * 587 + p.data[i + 2] * 114) / 1000;
    }
  }
  return { g, w, h };
}

/** Otsu's threshold: the gray level that best splits dark from light. */
export function otsu(g: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of g) hist[v]++;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = g.length - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}

const area = (q: Quad) => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p.x * n.y - n.x * p.y; }, 0)) / 2;

export function detectPage(p: Pixels): Quad | null {
  const scale = Math.min(1, MAX_SIDE / Math.max(p.width, p.height));
  const { g, w, h } = luminance(p, scale);
  const t = otsu(g);
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let bestSize = 0;
  let best: { tl: number; tr: number; br: number; bl: number } | null = null;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || g[start] <= t) continue;
    // Flood fill one bright blob, tracking its diagonal extremes.
    let top = 0, size = 0;
    stack[top++] = start;
    seen[start] = 1;
    let tl = start, tr = start, br = start, bl = start;
    let tlV = Infinity, trV = -Infinity, brV = -Infinity, blV = Infinity;
    while (top) {
      const i = stack[--top];
      size++;
      const x = i % w, y = (i / w) | 0;
      if (x + y < tlV) { tlV = x + y; tl = i; }
      if (x + y > brV) { brV = x + y; br = i; }
      if (x - y > trV) { trV = x - y; tr = i; }
      if (x - y < blV) { blV = x - y; bl = i; }
      if (x > 0 && !seen[i - 1] && g[i - 1] > t) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < w - 1 && !seen[i + 1] && g[i + 1] > t) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && !seen[i - w] && g[i - w] > t) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y < h - 1 && !seen[i + w] && g[i + w] > t) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (size > bestSize) { bestSize = size; best = { tl, tr, br, bl }; }
  }
  if (!best) return null;
  const frac = bestSize / (w * h);
  // Too small to be the page, or the page fills the photo already.
  if (frac < 0.15 || frac > 0.97) return null;
  const pt = (i: number) => ({ x: ((i % w) + 0.5) / scale, y: (((i / w) | 0) + 0.5) / scale });
  const q: Quad = [pt(best.tl), pt(best.tr), pt(best.br), pt(best.bl)];
  // The corners should hold most of the blob: a lumpy blob isn't a page.
  if (area(q) * scale * scale < bestSize * 0.8) return null;
  return q;
}
