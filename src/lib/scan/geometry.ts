/**
 * Document scanner math, pure so it's tested: corner ordering, the
 * perspective transform (a homography from 4 points), warping a photo flat,
 * and the page filters. Works on plain RGBA arrays, so it runs anywhere.
 */
export type Pt = { x: number; y: number };
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left
export type Filter = "auto" | "bw" | "color" | "original";
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Puts any 4 points in TL, TR, BR, BL order. */
export function orderCorners(pts: Pt[]): Quad {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...pts].sort((a, b) => a.y - a.x - (b.y - b.x));
  return [bySum[0], byDiff[0], bySum[3], byDiff[3]];
}

/** The page's size once flattened, capped on its long side. */
export function flatSize(q: Quad, maxSide = 2000): { w: number; h: number } {
  const w = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
  const h = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const s = Math.min(1, maxSide / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

/** Default crop when nothing was found: the whole photo, slightly inset. */
export function insetQuad(w: number, h: number, inset = 0.04): Quad {
  const dx = w * inset, dy = h * inset;
  return [{ x: dx, y: dy }, { x: w - dx, y: dy }, { x: w - dx, y: h - dy }, { x: dx, y: h - dy }];
}

/** Solves A·x = b (8x8) by Gaussian elimination with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Homography H (row-major 3x3, h33 = 1) mapping each src[i] to dst[i]. */
export function homography(src: Pt[], dst: Pt[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return [...solve(A, b), 1];
}

export function applyH(H: number[], p: Pt): Pt {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  return { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w };
}

/** Flattens the quad of `src` into a w x h page (bilinear sampling). */
export function warp(src: Pixels, q: Quad, w: number, h: number): Pixels {
  // Map each output pixel back into the photo.
  const H = homography([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], q);
  const out = new Uint8ClampedArray(w * h * 4);
  const { data, width: sw, height: sh } = src;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = H[6] * x + H[7] * y + H[8];
      const fx = Math.min(sw - 1.001, Math.max(0, (H[0] * x + H[1] * y + H[2]) / d));
      const fy = Math.min(sh - 1.001, Math.max(0, (H[3] * x + H[4] * y + H[5]) / d));
      const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = data[i00 + c] + (data[i10 + c] - data[i00 + c]) * ax;
        const bot = data[i01 + c] + (data[i11 + c] - data[i01 + c]) * ax;
        out[o + c] = top + (bot - top) * ay;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** Turns a page a quarter turn clockwise, `turns` times. */
export function rotate(p: Pixels, turns: number): Pixels {
  const t = ((turns % 4) + 4) % 4;
  if (!t) return p;
  const { width: w, height: h, data } = p;
  const W = t % 2 ? h : w, Hh = t % 2 ? w : h;
  const out = new Uint8ClampedArray(W * Hh * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [nx, ny] = t === 1 ? [h - 1 - y, x] : t === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
    const i = (y * w + x) * 4, o = (ny * W + nx) * 4;
    out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2]; out[o + 3] = 255;
  }
  return { data: out, width: W, height: Hh };
}

const lum = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/** Low and high brightness at the 2nd and 98th percentiles. */
function levels(d: Uint8ClampedArray): [number, number] {
  const hist = new Uint32Array(256);
  const step = Math.max(1, Math.floor(d.length / 4 / 60000)) * 4;
  let n = 0;
  for (let i = 0; i < d.length; i += step) { hist[lum(d, i) | 0]++; n++; }
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.02) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * 0.02) { hi = v; break; } }
  return hi - lo < 20 ? [0, 255] : [lo, hi];
}

/** The page filters: Auto (clean, bright paper), B&W document (crisp ink on
 * white, adaptive so shadows don't swallow writing), Color (punchier),
 * Original. Returns a new image. */
export function applyFilter(p: Pixels, f: Filter): Pixels {
  if (f === "original") return p;
  const { data, width: w, height: h } = p;
  const out = new Uint8ClampedArray(data.length);
  if (f === "bw") {
    // Mean of a local window (integral image) minus a margin = threshold.
    const W1 = w + 1;
    const integ = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += lum(data, (y * w + x) * 4);
        integ[(y + 1) * W1 + x + 1] = integ[y * W1 + x + 1] + row;
      }
    }
    const r = Math.max(8, Math.round(Math.min(w, h) / 24));
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const sum = integ[y1 * W1 + x1] - integ[y0 * W1 + x1] - integ[y1 * W1 + x0] + integ[y0 * W1 + x0];
        const mean = sum / ((x1 - x0) * (y1 - y0));
        const i = (y * w + x) * 4;
        const v = lum(data, i) < mean - 12 ? 0 : 255;
        out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255;
      }
    }
    return { data: out, width: w, height: h };
  }
  const [lo, hi] = levels(data);
  const k = 255 / (hi - lo);
  for (let i = 0; i < data.length; i += 4) {
    let rr = (data[i] - lo) * k, gg = (data[i + 1] - lo) * k, bb = (data[i + 2] - lo) * k;
    if (f === "auto") {
      // Lift paper toward white, keep ink.
      const l = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      const lift = l > 150 ? Math.min(1, (l - 150) / 80) * (255 - l) * 0.8 : 0;
      rr += lift; gg += lift; bb += lift;
    } else {
      const l = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      rr = l + (rr - l) * 1.3; gg = l + (gg - l) * 1.3; bb = l + (bb - l) * 1.3;
    }
    out[i] = rr; out[i + 1] = gg; out[i + 2] = bb; out[i + 3] = 255;
  }
  return { data: out, width: w, height: h };
}

/** Whether a detected outline held still (each corner moved less than
 * `tol` of the frame's width) between two looks. */
export function steady(a: Quad | null, b: Quad | null, frameW: number, tol = 0.025): boolean {
  if (!a || !b) return false;
  return a.every((p, i) => dist(p, b[i]) < frameW * tol);
}

/** "<assignment> - scan.pdf", safe as a file name. */
export function scanFileName(assignment: string): string {
  const base = assignment.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Homework";
  return `${base} - scan.pdf`;
}
