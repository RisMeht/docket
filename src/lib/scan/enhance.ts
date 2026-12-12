import type { Pixels } from "@/lib/scan/geometry";

/*
 * Page filters, the way Adobe Scan, CamScanner and Microsoft Lens do it
 * (research and sources: docs/SCANNER_FILTERS.md):
 *  1. The paper's colour under every pixel is estimated, per colour channel,
 *     on a small copy: a grey closing (max then min) wipes out the ink but
 *     keeps shadow edges where they are, a median drops what's left, a
 *     small blur smooths it.
 *  2. Glare (a glossy binder, a lamp's reflection) is light added on top, so
 *     it's estimated where the paper is near-white and brighter than its
 *     wide surroundings, and taken off before dividing.
 *  3. Each channel is divided by its own paper colour. That removes the
 *     shadow and the lamp's tint in one step: a hand shadow lit by bluer
 *     or warmer light no longer stays as a brown blotch (the 3.16 filter
 *     divided brightness only, with one white balance for the page).
 *  4. The look:
 *     - color ("Auto color", the default, like Magic Color): paper pure
 *       white, ink near black, pencil grey, pen and highlighter colours
 *       kept and a little richer, a light unsharp mask;
 *     - bw: Sauvola's local threshold on the flattened page with a short
 *       ramp, so strokes are solid with smooth edges and pencil stays;
 *     - gray: flattened brightness with a contrast curve;
 *     - original: the flattened photo as taken (perspective only).
 * `shadows` (0-1, default 1) is how much of the local lighting to remove:
 * 0 divides by one paper colour for the whole page.
 * Pure (plain RGBA arrays), so it runs in the scan worker and in tests.
 */
export type ScanFilter = "bw" | "gray" | "color" | "original";
export const DEFAULT_FILTER: ScanFilter = "color";
export const FILTERS: { id: ScanFilter; label: string }[] = [
  { id: "color", label: "Auto color" },
  { id: "bw", label: "B&W" },
  { id: "gray", label: "Grayscale" },
  { id: "original", label: "Original" },
];
export type EnhanceOptions = { shadows?: number };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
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

type Plane = { d: Float32Array; w: number; h: number };

/** Box-averaged R, G and B planes of RGBA, `sw` x `sh`, in one pass. */
function shrink3(data: Uint8ClampedArray, w: number, h: number, sw: number, sh: number): Plane[] {
  const r = new Float32Array(sw * sh), g = new Float32Array(sw * sh), b = new Float32Array(sw * sh), n = new Float32Array(sw * sh);
  const cols = new Int32Array(w);
  for (let x = 0; x < w; x++) cols[x] = Math.min(sw - 1, ((x * sw) / w) | 0);
  for (let y = 0; y < h; y++) {
    const row = Math.min(sh - 1, ((y * sh) / h) | 0) * sw;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      const o = row + cols[x];
      r[o] += data[i]; g[o] += data[i + 1]; b[o] += data[i + 2]; n[o]++;
    }
  }
  for (let o = 0; o < n.length; o++) { const k = n[o] ? 1 / n[o] : 0; r[o] *= k; g[o] *= k; b[o] *= k; }
  return [r, g, b].map((d) => ({ d, w: sw, h: sh }));
}

/** Max (or min) over a window of 2r+1 along one line, O(1) per sample
 * (van Herk / Gil-Werman): block-wise running extremes from both ends. */
function line1(src: Float32Array, dst: Float32Array, start: number, n: number, stride: number, r: number, max: boolean, g: Float32Array, hh: Float32Array) {
  const k = 2 * r + 1;
  for (let i = 0, b = 0; i < n; i++, b++) {
    if (b === k) b = 0;
    const v = src[start + i * stride];
    g[i] = b === 0 ? v : max ? (v > g[i - 1] ? v : g[i - 1]) : (v < g[i - 1] ? v : g[i - 1]);
  }
  for (let i = n - 1; i >= 0; i--) {
    const v = src[start + i * stride];
    hh[i] = i === n - 1 || (i + 1) % k === 0 ? v : max ? (v > hh[i + 1] ? v : hh[i + 1]) : (v < hh[i + 1] ? v : hh[i + 1]);
  }
  for (let i = 0; i < n; i++) {
    const lo = i - r < 0 ? 0 : i - r, hi = i + r > n - 1 ? n - 1 : i + r;
    // [lo, hi] spans at most two blocks: the suffix of lo's, the prefix of
    // hi's. Inside one block (a window cut short at an end) one of them is
    // exactly the window.
    const bl = (lo / k) | 0, bh = (hi / k) | 0;
    if (bl === bh) { dst[start + i * stride] = lo === bl * k ? g[hi] : hh[lo]; continue; }
    const a = hh[lo], b = g[hi];
    dst[start + i * stride] = max ? (a > b ? a : b) : (a < b ? a : b);
  }
}

/** Separable max or min over a (2r+1) square. */
export function extreme(p: Plane, r: number, max: boolean): Plane {
  const { w, h } = p;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const g = new Float32Array(Math.max(w, h)), hh = new Float32Array(Math.max(w, h));
  for (let y = 0; y < h; y++) line1(p.d, tmp, y * w, w, 1, r, max, g, hh);
  for (let x = 0; x < w; x++) line1(tmp, out, x, h, w, r, max, g, hh);
  return { d: out, w, h };
}

/** Median of five, by a sorting network (no allocation). */
export function med5(a: number, b: number, c: number, d: number, e: number): number {
  let t: number;
  if (a > b) { t = a; a = b; b = t; }
  if (d > e) { t = d; d = e; e = t; }
  if (a > d) { t = a; a = d; d = t; t = b; b = e; e = t; }
  if (c > b) { if (b < d) return c < d ? c : d; return b < e ? b : e; }
  if (c > d) return c < e ? c : e;
  return b < d ? b : d;
}

/** Separable median of 5 (rows, then columns): keeps edges, drops specks. */
export function median5(p: Plane): Plane {
  const { w, h } = p, d = p.d;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  // Neighbour columns/rows, clamped at the edges, worked out once.
  const cx = new Int32Array(w * 5), cy = new Int32Array(h * 5);
  for (let x = 0; x < w; x++) for (let k = 0; k < 5; k++) { const v = x + k - 2; cx[x * 5 + k] = v < 0 ? 0 : v > w - 1 ? w - 1 : v; }
  for (let y = 0; y < h; y++) for (let k = 0; k < 5; k++) { const v = y + k - 2; cy[y * 5 + k] = (v < 0 ? 0 : v > h - 1 ? h - 1 : v) * w; }
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0, j = 0; x < w; x++, j += 5) tmp[r + x] = med5(d[r + cx[j]], d[r + cx[j + 1]], d[r + x], d[r + cx[j + 3]], d[r + cx[j + 4]]);
  }
  for (let y = 0; y < h; y++) {
    const j = y * 5, a = cy[j], b = cy[j + 1], c = y * w, e = cy[j + 3], f = cy[j + 4];
    for (let x = 0; x < w; x++) out[c + x] = med5(tmp[a + x], tmp[b + x], tmp[c + x], tmp[e + x], tmp[f + x]);
  }
  return { d: out, w, h };
}

/** Separable box blur of radius r (running sums, edges clamped). */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let k = -r; k <= r; k++) s += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / n;
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / n;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

const quantile = (v: Float32Array, q: number, stride = 1): number => {
  // A typed array sorts numerically and natively (no comparator calls).
  const s = new Float32Array(Math.ceil(v.length / stride));
  for (let i = 0, k = 0; i < v.length; i += stride, k++) s[k] = v[i];
  s.sort();
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

/** Fills cells where `hole` is set from the valid cells around them
 * (push-pull: averaged down a pyramid, then interpolated back up). */
export function fillHoles(d: Float32Array, hole: Float32Array, w: number, h: number): Float32Array {
  let any = false;
  for (let o = 0; o < hole.length; o++) if (hole[o]) { any = true; break; }
  if (!any) return d;
  // Down: each level keeps the mean of its valid children and their weight.
  const levels: { v: Float32Array; wt: Float32Array; w: number; h: number }[] = [];
  let v = new Float32Array(w * h), wt = new Float32Array(w * h);
  for (let o = 0; o < v.length; o++) { wt[o] = hole[o] ? 0 : 1; v[o] = wt[o] ? d[o] : 0; }
  let cw = w, ch = h;
  levels.push({ v, wt, w: cw, h: ch });
  while (cw > 1 || ch > 1) {
    const nw = Math.max(1, Math.ceil(cw / 2)), nh = Math.max(1, Math.ceil(ch / 2));
    const nv = new Float32Array(nw * nh), nwt = new Float32Array(nw * nh);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const o = y * cw + x, t = (y >> 1) * nw + (x >> 1);
      nv[t] += v[o] * wt[o]; nwt[t] += wt[o];
    }
    for (let t = 0; t < nv.length; t++) nv[t] = nwt[t] ? nv[t] / nwt[t] : 0;
    for (let t = 0; t < nwt.length; t++) nwt[t] = Math.min(1, nwt[t]);
    v = nv; wt = nwt; cw = nw; ch = nh;
    levels.push({ v, wt, w: cw, h: ch });
  }
  // Up: a cell with no valid children takes its parent level's value,
  // interpolated (bilinear) so filled areas are smooth, not blocky.
  for (let k = levels.length - 2; k >= 0; k--) {
    const L = levels[k], P = levels[k + 1];
    for (let y = 0; y < L.h; y++) {
      const fy = Math.min(P.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = fy | 0, y1 = Math.min(P.h - 1, y0 + 1), ay = fy - y0;
      for (let x = 0; x < L.w; x++) {
        const o = y * L.w + x;
        if (L.wt[o] >= 1) continue;
        const fx = Math.min(P.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = fx | 0, x1 = Math.min(P.w - 1, x0 + 1), ax = fx - x0;
        const pv = (P.v[y0 * P.w + x0] * (1 - ax) + P.v[y0 * P.w + x1] * ax) * (1 - ay) + (P.v[y1 * P.w + x0] * (1 - ax) + P.v[y1 * P.w + x1] * ax) * ay;
        L.v[o] = L.v[o] * L.wt[o] + pv * (1 - L.wt[o]);
      }
    }
  }
  const out = new Float32Array(d.length);
  for (let o = 0; o < out.length; o++) out[o] = hole[o] ? levels[0].v[o] : d[o];
  return out;
}

/** The paper's colour (R, G, B planes, 0-255) on a small grid, with glare
 * (added light) estimated separately. Exported for tests. */
export function paperModel(p: Pixels, shadows = 1, keepColour = true): { bg: Plane[]; glare: Plane } {
  const { data, width: w, height: h } = p;
  const k = Math.min(1, 640 / Math.max(w, h));
  const sw = Math.max(8, Math.round(w * k)), sh = Math.max(8, Math.round(h * k));
  // Ink strokes and letters are well under 1% of the page's long side.
  const r = Math.max(2, Math.round(Math.max(sw, sh) * 0.011));
  const closed = shrink3(data, w, h, sw, sh).map((p0) => median5(extreme(extreme(p0, r, true), r, false))); // closing: ink out, edges kept
  const n = sw * sh;
  // Highlighter and other wide colour is too big for the closing to wipe
  // out, so it would pass for paper and be divided away. Cells far more
  // colourful than the page's paper are filled in from the paper around them.
  const chroma = new Float32Array(n);
  for (let o = 0; o < n; o++) {
    const a = closed[0].d[o], b = closed[1].d[o], c = closed[2].d[o];
    const mx = Math.max(a, b, c);
    chroma[o] = mx > 0 ? (mx - Math.min(a, b, c)) / mx : 0;
  }
  const paperChroma = quantile(chroma, 0.5, 3);
  const colourBar = Math.max(0.28, paperChroma + 0.18);
  const colour = new Float32Array(n);
  if (keepColour) {
    // Highlighter is nearly as bright as the paper around it; a shadow
    // (however warm or blue) is much darker, so it stays a shadow.
    const Lc = new Float32Array(n);
    for (let o = 0; o < n; o++) Lc[o] = 0.299 * closed[0].d[o] + 0.587 * closed[1].d[o] + 0.114 * closed[2].d[o];
    const around = extreme({ d: Lc, w: sw, h: sh }, Math.max(3, Math.round(Math.max(sw, sh) * 0.05)), true).d;
    // ...and bright against the page's paper as a whole: inside a big deep
    // shadow everything nearby is dark, so "as bright as around it" alone
    // would take a brown shadow for highlighter.
    const pagePaper = quantile(Lc, 0.75, 3);
    for (let o = 0; o < n; o++) colour[o] = chroma[o] > colourBar && Lc[o] > Math.max(around[o] * 0.68, pagePaper * 0.62) ? 1 : 0;
  }
  const hole = extreme({ d: colour, w: sw, h: sh }, 2, true).d;
  const bg = closed.map((pl) => ({ d: boxBlur(fillHoles(pl.d, hole, sw, sh), sw, sh, 1), w: sw, h: sh }));
  // One paper colour for the whole page: the brightest common paper.
  const global = bg.map((pl) => quantile(pl.d, 0.75, 3));
  // Glare: where the paper is near white, neutral and clearly brighter
  // than its wide surroundings (a broad median of the paper's brightness).
  const L = new Float32Array(n);
  for (let o = 0; o < n; o++) L[o] = 0.299 * bg[0].d[o] + 0.587 * bg[1].d[o] + 0.114 * bg[2].d[o];
  const big = Math.max(3, Math.round(Math.max(sw, sh) * 0.06));
  const ref = boxBlur(extreme(extreme({ d: L, w: sw, h: sh }, big, false), big, true).d, sw, sh, big);
  const glare = new Float32Array(n);
  for (let o = 0; o < n; o++) {
    const mx = Math.max(bg[0].d[o], bg[1].d[o], bg[2].d[o]), mn = Math.min(bg[0].d[o], bg[1].d[o], bg[2].d[o]);
    const neutral = 1 - smooth(0.08, 0.2, (mx - mn) / Math.max(1, mx));
    const extra = L[o] - ref[o] * 1.03;
    glare[o] = extra > 0 && L[o] > 200 ? Math.min(extra, L[o] * 0.45) * neutral * smooth(200, 235, L[o]) : 0;
  }
  const g = boxBlur(glare, sw, sh, 2);
  if (shadows < 1) {
    for (let c = 0; c < 3; c++) {
      const d = bg[c].d;
      for (let o = 0; o < n; o++) d[o] = Math.exp(Math.log(Math.max(1, d[o])) * shadows + Math.log(Math.max(1, global[c])) * (1 - shadows));
    }
  }
  return { bg, glare: { d: g, w: sw, h: sh } };
}

/** Walks the page row by row with the paper model interpolated under each
 * pixel: per row the four small planes are interpolated down once, then
 * only across. `row(y, pr, pg, pb, gl, x0s, x1s, fxs)` gets those rows. */
type Model = { sw: number; sh: number; planes: Float32Array[]; x0s: Int32Array; x1s: Int32Array; fxs: Float32Array; rows: Float32Array[] };
function model(p: Pixels, shadows: number, keepColour: boolean): Model {
  const { width: w } = p;
  const { bg, glare } = paperModel(p, shadows, keepColour);
  const sw = bg[0].w, sh = bg[0].h;
  const fxs = new Float32Array(w), x0s = new Int32Array(w), x1s = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / w - 0.5));
    x0s[x] = fx | 0; x1s[x] = Math.min(sw - 1, x0s[x] + 1); fxs[x] = fx - x0s[x];
  }
  const planes = [bg[0].d, bg[1].d, bg[2].d, glare.d];
  return { sw, sh, planes, x0s, x1s, fxs, rows: planes.map(() => new Float32Array(sw)) };
}
function modelRow(m: Model, y: number, h: number) {
  const { sw, sh } = m;
  const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / h - 0.5));
  const y0 = fy | 0, y1 = Math.min(sh - 1, y0 + 1), ay = fy - y0, a0 = y0 * sw, a1 = y1 * sw;
  for (let k = 0; k < 4; k++) {
    const src = m.planes[k], dst = m.rows[k];
    for (let x = 0; x < sw; x++) dst[x] = src[a0 + x] + (src[a1 + x] - src[a0 + x]) * ay;
  }
}

/** Flattened brightness of every pixel (1 = paper). */
function flatLuma(p: Pixels, m: Model): Float32Array {
  const { data, width: w, height: h } = p;
  const L = new Float32Array(w * h);
  const { x0s, x1s, fxs, rows } = m;
  const q0 = rows[0], q1 = rows[1], q2 = rows[2], q3 = rows[3];
  for (let y = 0; y < h; y++) {
    modelRow(m, y, h);
    for (let x = 0, o = y * w, i = o * 4; x < w; x++, o++, i += 4) {
      const a = x0s[x], b = x1s[x], ax = fxs[x];
      const gl = q3[a] + (q3[b] - q3[a]) * ax;
      let pr = q0[a] + (q0[b] - q0[a]) * ax - gl; if (pr < 12) pr = 12;
      let pg = q1[a] + (q1[b] - q1[a]) * ax - gl; if (pg < 12) pg = 12;
      let pb = q2[a] + (q2[b] - q2[a]) * ax - gl; if (pb < 12) pb = 12;
      L[o] = (0.299 * (data[i] - gl)) / pr + (0.587 * (data[i + 1] - gl)) / pg + (0.114 * (data[i + 2] - gl)) / pb;
    }
  }
  return L;
}

/** 3x3 box blur (edges clamped), the fast path for the unsharp mask. */
function blur3(src: Float32Array, w: number, h: number): Float32Array {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const r = y * w;
    tmp[r] = (2 * src[r] + src[r + (w > 1 ? 1 : 0)]) / 3;
    for (let x = 1; x < w - 1; x++) tmp[r + x] = (src[r + x - 1] + src[r + x] + src[r + x + 1]) / 3;
    if (w > 1) tmp[r + w - 1] = (src[r + w - 2] + 2 * src[r + w - 1]) / 3;
  }
  for (let y = 0; y < h; y++) {
    const r = y * w, u = (y > 0 ? y - 1 : 0) * w, d = (y < h - 1 ? y + 1 : h - 1) * w;
    for (let x = 0; x < w; x++) out[r + x] = (tmp[u + x] + tmp[r + x] + tmp[d + x]) / 3;
  }
  return out;
}

/** Sauvola thresholds on the flattened brightness, from local stats at a
 * quarter of the size (plenty for a threshold, a sixteenth of the memory). */
function sauvola(L: Float32Array, w: number, h: number, k: number): { T: Float32Array; sw: number; sh: number } {
  const q = 4, sw = Math.max(1, Math.ceil(w / q)), sh = Math.max(1, Math.ceil(h / q));
  const m = new Float32Array(sw * sh), m2 = new Float32Array(sw * sh), n = new Float32Array(sw * sh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = ((y / q) | 0) * sw + ((x / q) | 0), v = Math.min(1.2, L[y * w + x]);
    m[o] += v; m2[o] += v * v; n[o]++;
  }
  for (let o = 0; o < m.length; o++) { m[o] /= n[o] || 1; m2[o] /= n[o] || 1; }
  const r = Math.max(2, Math.round(Math.max(sw, sh) / 30));
  const mean = boxBlur(m, sw, sh, r), mean2 = boxBlur(m2, sw, sh, r);
  const T = new Float32Array(sw * sh);
  for (let o = 0; o < T.length; o++) {
    const s = Math.sqrt(Math.max(0, mean2[o] - mean[o] * mean[o]));
    T[o] = Math.min(0.86, Math.max(0.42, mean[o] * (1 + k * (s / 0.5 - 1))));
  }
  return { T, sw, sh };
}

/** The page with a filter applied. Returns a new image (or `p` for original).
 * Two passes over the page: flattened brightness (for the unsharp mask and
 * the paper level), then each pixel divided by its paper again and toned.
 * Written as plain loops over typed arrays: Safari runs closures and
 * per-pixel calls far slower than Chrome. */
export function enhance(p: Pixels, f: ScanFilter, opts: EnhanceOptions = {}): Pixels {
  if (f === "original") return p;
  const { data, width: w, height: h } = p;
  const shadows = clamp01(opts.shadows ?? 1);
  // B&W lets highlighter go white; colour and grey keep it.
  const m = model(p, shadows, f !== "bw");
  const L = flatLuma(p, m);
  // Paper sits near 1 after dividing; its exact level (the page's middle
  // brightness, paper being most of a page) becomes pure white.
  const paper = Math.min(1.08, Math.max(0.8, quantile(L, 0.55, 97)));
  const inv = 1 / paper;
  // Light unsharp mask on brightness only (3x3 blur, radius ~1 px).
  const soft = blur3(L, w, h);
  const amount = f === "bw" ? 0.5 : 0.9;
  // Tone curves as lookup tables over 0-1.5 of the paper's brightness, and
  // the colour-keeping ramp over chroma 0-0.25.
  const STEPS = 3072, toIdx = STEPS / 1.5, CS = 1024, cIdx = CS / 0.25;
  const lut = new Float32Array(STEPS + 1), satLut = new Float32Array(STEPS + 1), keepLut = new Float32Array(CS + 1);
  for (let k = 0; k <= STEPS; k++) {
    const v = k / toIdx;
    lut[k] = f === "gray" ? 255 * Math.pow(clamp01((v - 0.14) / 0.76), 1.3) : 255 * Math.pow(clamp01((v - 0.24) / 0.66), 1.45);
    satLut[k] = 1.35 * 255 * (1 - smooth(0.84, 0.95, v));
  }
  for (let k = 0; k <= CS; k++) keepLut[k] = smooth(0.035, 0.09, k / cIdx);
  const out = new Uint8ClampedArray(w * h * 4);
  const S = f === "bw" ? sauvola(L, w, h, 0.12) : null;
  const { x0s, x1s, fxs, rows } = m;
  const q0 = rows[0], q1 = rows[1], q2 = rows[2], q3 = rows[3];
  const bw = f === "bw", gray = f === "gray";
  for (let y = 0; y < h; y++) {
    modelRow(m, y, h);
    const trow = S ? Math.min(S.sh - 1, y >> 2) * S.sw : 0;
    for (let x = 0, o = y * w, i = o * 4; x < w; x++, o++, i += 4) {
      const l = L[o];
      const xs = (l + amount * (l - soft[o])) * inv;
      let k = (xs * toIdx) | 0; if (k < 0) k = 0; else if (k > STEPS) k = STEPS;
      if (gray) {
        const v = lut[k];
        out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
        continue;
      }
      // Each channel over its own paper, again (cheaper than keeping three
      // page-sized planes from the first pass).
      const a = x0s[x], b = x1s[x], ax = fxs[x];
      const gl = q3[a] + (q3[b] - q3[a]) * ax;
      let pr = q0[a] + (q0[b] - q0[a]) * ax - gl; if (pr < 12) pr = 12;
      let pg = q1[a] + (q1[b] - q1[a]) * ax - gl; if (pg < 12) pg = 12;
      let pb = q2[a] + (q2[b] - q2[a]) * ax - gl; if (pb < 12) pb = 12;
      const r = (data[i] - gl) / pr, g = (data[i + 1] - gl) / pg, bl = (data[i + 2] - gl) / pb;
      if (bw) {
        const t = S!.T[trow + Math.min(S!.sw - 1, x >> 2)] * inv;
        // Light blue ruled lines drop out (pencil is grey, blue pen is dark).
        const bu = bl - r, li = l * inv;
        const blue = bu <= 0.05 || li <= 0.6 ? 0 : smooth(0.05, 0.14, bu) * smooth(0.6, 0.75, li);
        const z = xs + blue * 0.25, lo = t - 0.07;
        const v = z <= lo ? 0 : z >= t + 0.025 ? 255 : 255 * smooth(lo, t + 0.025, z);
        out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
        continue;
      }
      // Auto color. Brightness: paper and its grain to white, ink near
      // black, pencil grey. Colour on top, a little richer; kept wherever
      // it's clearly there (a faint red pen circle too) and faded out on
      // near-white, near-grey paper so its grain isn't coloured noise.
      const r0 = r - l, g0 = g - l, b0 = bl - l;
      let c = r0 < 0 ? -r0 : r0;
      const cg = g0 < 0 ? -g0 : g0, cb = b0 < 0 ? -b0 : b0;
      if (cg > c) c = cg;
      if (cb > c) c = cb;
      let ci = (c * inv * cIdx) | 0; if (ci > CS) ci = CS;
      const kf = keepLut[ci];
      let li = (l * inv * toIdx) | 0; if (li < 0) li = 0; else if (li > STEPS) li = STEPS;
      const keep = kf * 369.75; // 1.45 * 255
      const sat = (satLut[li] > keep ? satLut[li] : keep) * inv;
      const y1 = lut[k] - 34 * kf;
      out[i] = y1 + r0 * sat;
      out[i + 1] = y1 + g0 * sat;
      out[i + 2] = y1 + b0 * sat;
      out[i + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}
