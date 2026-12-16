/**
 * Document scanner math, pure so it's tested: corner ordering, the
 * perspective transform (a homography from 4 points), warping a photo flat
 * and turning it. The page filters are in lib/scan/enhance. Works on plain RGBA arrays, so it runs anywhere.
 */
export type Pt = { x: number; y: number };
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left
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

/** Whether a detected outline held still (each corner moved less than
 * `tol` of the frame's width) between two looks. */
export function steady(a: Quad | null, b: Quad | null, frameW: number, tol = 0.025): boolean {
  if (!a || !b) return false;
  return a.every((p, i) => dist(p, b[i]) < frameW * tol);
}

/** Crops a strip of desk left along any side of a flattened page. Each
 * line across a side is read from the outside in: desk is a run of pixels
 * clearly darker than the paper that ends in a sharp step up to paper
 * (within 4 px) inside the outer `max` of the side. When enough lines
 * agree (a strip, or a wedge from a slightly turned outline), the side is
 * cut at the 85th percentile of their depths. A soft shadow reaching the
 * edge has no sharp step, and a stray stroke is too few lines, so both
 * stay. Pure, tested. */
export function trimTable(p: Pixels, max = 0.035): Pixels {
  const { data, width: w, height: h } = p;
  const lum = (x: number, y: number) => { const i = (y * w + x) * 4; return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; };
  // The paper's brightness: the middle of the page, bright side.
  const s: number[] = [];
  for (let y = Math.round(h * 0.2); y < h * 0.8; y += 7) for (let x = Math.round(w * 0.2); x < w * 0.8; x += 7) s.push(lum(x, y));
  s.sort((a, b) => a - b);
  const paper = s[Math.floor(s.length * 0.7)] ?? 255;
  const cut = [0, 0, 0, 0];
  for (let side = 0; side < 4; side++) {
    const horiz = side === 0 || side === 2; // top / bottom: lines are columns
    const len = horiz ? w : h, depth = Math.max(3, Math.round((horiz ? h : w) * max));
    const at = (t: number, i: number) => lum(horiz ? t : side === 1 ? w - 1 - i : i, horiz ? (side === 0 ? i : h - 1 - i) : t);
    const cuts: number[] = [];
    let lines = 0;
    for (let t = Math.round(len * 0.02); t < len * 0.98; t += 3) {
      lines++;
      if (at(t, 0) > paper * 0.72) continue; // starts on paper
      let sum = 0;
      for (let i = 1; i <= depth; i++) {
        sum += at(t, i - 1);
        const v = at(t, i);
        if (v < paper * 0.85) continue;
        // A sharp step up to paper that stays paper, with desk outside.
        const before = at(t, Math.max(0, i - 4));
        if (before < paper * 0.72 && at(t, Math.min(depth + 3, i + 3)) > paper * 0.85 && sum / i < paper * 0.75) cuts.push(i + 2);
        break;
      }
    }
    if (cuts.length < lines * 0.06) continue;
    cuts.sort((a, b) => a - b);
    cut[side] = cuts[Math.floor(cuts.length * 0.85)];
  }
  const [t, r, b, l] = cut;
  if (!t && !r && !b && !l) return p;
  const W = w - l - r, H = h - t - b;
  if (W < w * 0.85 || H < h * 0.85) return p;
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) out.set(data.subarray(((y + t) * w + l) * 4, ((y + t) * w + l + W) * 4), y * W * 4);
  return { data: out, width: W, height: H };
}
