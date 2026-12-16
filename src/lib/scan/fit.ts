import type { Pt, Quad } from "@/lib/scan/geometry";

/*
 * Picks and sharpens the page outline. Two detectors guess (a neural corner
 * model and a classic edge detector); they fail on different photos, so
 * each guess is checked against the picture itself: a real page edge has a
 * steady change of brightness all along each side. The guess with the best
 * edges wins, and each of its sides is then nudged onto the strongest edge
 * nearby, which turns "about right" corners into exact ones. Pure, tested.
 */

export type Gray = { data: Float32Array; width: number; height: number };

/** Twice the signed area (shoelace). */
const area2 = (q: Quad) => { let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y; } return a; };
/** Every turn bends the same way: a real, unfolded four-sided page. */
function convex(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(z) < 1e-6) return false;
    if (sign && Math.sign(z) !== sign) return false;
    sign = Math.sign(z);
  }
  return true;
}
/** A quad that's really a page: inside the picture, convex, not a sliver. */
export function sane(q: Quad, w: number, h: number, minShare = 0.08): boolean {
  if (q.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < -w * 0.05 || p.y < -h * 0.05 || p.x > w * 1.05 || p.y > h * 1.05)) return false;
  return convex(q) && Math.abs(area2(q)) / 2 > w * h * minShare;
}
export const clampQuad = (q: Quad, w: number, h: number) => q.map((p) => ({ x: Math.max(0, Math.min(w, p.x)), y: Math.max(0, Math.min(h, p.y)) })) as Quad;
/** The page's share of the frame (0-1). */
export const share = (q: Quad, w: number, h: number) => Math.abs(area2(q)) / 2 / (w * h);
/** Below this an outline isn't on real edges: no page. */
export const FOUND = 0.5;

/** Brightness 0-255 of RGBA pixels. */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Gray {
  const data = new Float32Array(width * height);
  for (let i = 0, o = 0; o < data.length; i += 4, o++) data[o] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  return { data, width, height };
}

const at = (g: Gray, x: number, y: number): number => {
  if (x < 0 || y < 0 || x > g.width - 1 || y > g.height - 1) return NaN;
  const x0 = x | 0, y0 = y | 0, x1 = Math.min(x0 + 1, g.width - 1), y1 = Math.min(y0 + 1, g.height - 1);
  const fx = x - x0, fy = y - y0, d = g.data, w = g.width;
  return (d[y0 * w + x0] * (1 - fx) + d[y0 * w + x1] * fx) * (1 - fy) + (d[y1 * w + x0] * (1 - fx) + d[y1 * w + x1] * fx) * fy;
};

const centroid = (q: Quad): Pt => ({ x: (q[0].x + q[1].x + q[2].x + q[3].x) / 4, y: (q[0].y + q[1].y + q[2].y + q[3].y) / 4 });

type Edge = { strength: number; hits: number; seen: number };
const N = 32;

/** How much a side looks like a page edge: the average brightness step
 * across it (same direction all along), and the share of points with a
 * clear step. Points off the picture don't count either way. */
function edge(g: Gray, a: Pt, b: Pt, c: Pt, step: number): Edge {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  if ((c.x - mx) * nx + (c.y - my) * ny > 0) { nx = -nx; ny = -ny; } // point outward
  let sum = 0, hits = 0, seen = 0;
  for (let i = 0; i < N; i++) {
    const t = 0.1 + (0.8 * i) / (N - 1);
    const px = a.x + dx * t, py = a.y + dy * t;
    const inside = at(g, px - nx * step, py - ny * step), outside = at(g, px + nx * step, py + ny * step);
    if (Number.isNaN(inside) || Number.isNaN(outside)) continue;
    const d = inside - outside;
    seen++; sum += d;
    if (Math.abs(d) > 10) hits++;
  }
  return { strength: seen ? Math.abs(sum) / seen : 0, hits, seen };
}

/** 0-1: how well the outline sits on real edges. Sides that run off the
 * picture (a page bigger than the view) count as half. */
export function support(g: Gray, q: Quad): number {
  const c = centroid(q), step = Math.max(2, Math.hypot(g.width, g.height) * 0.006);
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const e = edge(g, q[i], q[(i + 1) % 4], c, step);
    total += e.seen < N * 0.4 ? 0.5 : (e.hits / e.seen) * Math.min(1, e.strength / 25);
  }
  return total / 4;
}

/** Where two lines (a1-a2, b1-b2) cross. */
function cross(a1: Pt, a2: Pt, b1: Pt, b2: Pt): Pt | null {
  const d = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(d) < 1e-9) return null;
  const s = a1.x * a2.y - a1.y * a2.x, t = b1.x * b2.y - b1.y * b2.x;
  return { x: (s * (b1.x - b2.x) - (a1.x - a2.x) * t) / d, y: (s * (b1.y - b2.y) - (a1.y - a2.y) * t) / d };
}

/** Moves each side (both ends separately, across the side) onto the
 * strongest edge within `reach` of the picture's diagonal, then puts the
 * corners where the new sides meet. */
export function refine(g: Gray, q: Quad, reach = 0.035, stepPx?: number): Quad {
  const diag = Math.hypot(g.width, g.height), r = diag * reach, step = stepPx ?? Math.max(2, diag * 0.006);
  const c = centroid(q);
  const sides: [Pt, Pt][] = [];
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    const move = (p: Pt, o: number): Pt => ({ x: p.x + nx * o, y: p.y + ny * o });
    const base = edge(g, a, b, c, step);
    if (base.seen < N * 0.4) { sides.push([a, b]); continue; } // off the picture: keep it
    let best = { s: base.strength, oa: 0, ob: 0 };
    const search = (ca: number, cb: number, span: number, inc: number) => {
      for (let oa = ca - span; oa <= ca + span + 1e-9; oa += inc)
        for (let ob = cb - span; ob <= cb + span + 1e-9; ob += inc) {
          const e = edge(g, move(a, oa), move(b, ob), c, step);
          if (e.seen >= N * 0.6 && e.strength > best.s) best = { s: e.strength, oa, ob };
        }
    };
    search(0, 0, r, r / 8);
    search(best.oa, best.ob, r / 8, Math.max(0.5, r / 32));
    sides.push([move(a, best.oa), move(b, best.ob)]);
  }
  const out: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const prev = sides[(i + 3) % 4], cur = sides[i];
    const p = cross(prev[0], prev[1], cur[0], cur[1]);
    if (!p || Math.hypot(p.x - q[i].x, p.y - q[i].y) > r * 2.5) return q; // went somewhere odd
    out.push(p);
  }
  return out as Quad;
}

const area = (q: Quad) => Math.abs(area2(q)) / 2;

/** The best of the guesses, sharpened, with how sure it is (0-1). A page's
 * ruled area or text block also has edges, so when a bigger outline around
 * the winner has good edges too, the bigger one is the page. */
export function pick(g: Gray, guesses: (Quad | null | undefined)[]): { quad: Quad; score: number } | null {
  const fits = guesses.filter((q): q is Quad => !!q && sane(q, g.width, g.height)).map((q) => { const r = refine(g, q); return { quad: r, score: support(g, r), area: area(r) }; });
  if (!fits.length) return null;
  fits.sort((x, y) => y.score - x.score);
  let best = fits[0];
  for (const f of fits.slice(1)) if (f.score >= 0.55 && f.area > best.area * 1.08 && f.score > best.score - 0.25) best = f;
  return sane(best.quad, g.width, g.height) ? { quad: clampQuad(best.quad, g.width, g.height), score: best.score } : null;
}

/** Corners from a small copy, made exact on the full photo: each side is
 * nudged (within ~1% of the diagonal) onto the paper's edge in a
 * half-size copy, measured 3 px either side of it, so a corner that was
 * 4 px off at 1000 px no longer leaves a sliver of table. */
export function refineStill(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, q: Quad): Quad {
  const k = Math.min(1, 2200 / Math.max(width, height));
  const w = Math.max(1, Math.round(width * k)), h = Math.max(1, Math.round(height * k));
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(height - 1, Math.round(y / k));
    for (let x = 0; x < w; x++) {
      const i = (sy * width + Math.min(width - 1, Math.round(x / k))) * 4;
      data[y * w + x] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    }
  }
  const g = { data, width: w, height: h };
  const small = q.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad;
  // Coarse (edge probed 3 px either side), then fine (1 px): a probe that
  // straddles the edge reads the same anywhere within its reach.
  const r = refine(g, refine(g, small, 0.009, 3), 0.0025, 1);
  return clampQuad(r.map((p) => ({ x: p.x / k, y: p.y / k })) as Quad, width, height);
}
