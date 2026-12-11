/*
 * The scanner's eyes, all on the phone (nothing leaves it): scanic (MIT,
 * github.com/marquaye/scanic). Its small WebAssembly edge detector follows
 * the page in the live camera, and its neural corner detector (DocCornerNet,
 * scanic-ml, MIT) places the corners on each kept photo. The model and its
 * runtime are served from our own /vendor/scanic-ml.
 */
import type { CornerPoints, Scanner as ScanicScanner } from "scanic";
import { insetQuad, type Quad } from "@/lib/scan/geometry";

const ML = { assetBaseUrl: "/vendor/scanic-ml/", modelFetchTimeoutMs: 20_000 };

let lib: Promise<typeof import("scanic")> | null = null;
const loadScanic = () => (lib ??= import("scanic").catch((e) => { lib = null; throw e; }));

// scanic loads its neural detector with a relative import the bundler leaves
// alone, so it's served from /vendor/scanic-ml and imported from there.
type MlResult = { success: boolean; corners: CornerPoints | null; score: number | null };
type MlModule = { detectDocumentMl: (img: HTMLCanvasElement, o: typeof ML & { minScore?: number }) => Promise<MlResult>; initializeMl: (o: typeof ML) => Promise<void> };
let ml: Promise<MlModule> | null = null;
const ML_URL = "/vendor/scanic-ml/scanic-mlDetector.js";
const loadMl = () => (ml ??= (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ML_URL) as Promise<MlModule>).catch((e) => { ml = null; throw e; }));

export const toQuad = (c: CornerPoints): Quad => [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft].map((p) => ({ x: p.x, y: p.y })) as Quad;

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

let live: Promise<ScanicScanner> | null = null;
/** The live camera's outline, from a small copy of the frame. */
export async function detectLive(frame: HTMLCanvasElement): Promise<Quad | null> {
  live ??= loadScanic().then(async (s) => { const sc = new s.Scanner({ mode: "detect", maxProcessingDimension: 480 }); await sc.initialize(); return sc; }).catch((e) => { live = null; throw e; });
  const r = await (await live).scan(frame, { mode: "detect", maxProcessingDimension: 480, minDetectionConfidence: 0.45 });
  if (!r.success || !r.corners) return null;
  const q = toQuad(r.corners);
  return sane(q, frame.width, frame.height) ? q : null;
}

/** The neural detector on a frame: slower, better corners. */
export async function detectMl(frame: HTMLCanvasElement, minScore = 0.55): Promise<Quad | null> {
  const r = await (await loadMl()).detectDocumentMl(frame, { ...ML, minScore }).catch(() => null);
  if (!r?.success || !r.corners || (r.score ?? 1) < minScore) return null;
  const q = toQuad(r.corners);
  return sane(q, frame.width, frame.height) ? clampQuad(q, frame.width, frame.height) : null;
}

/** Starts loading both detectors (the camera is opening meanwhile). */
export function warmEngine() {
  void loadScanic().catch(() => null);
  void loadMl().then((m) => m.initializeMl(ML)).catch(() => null);
}

/** The best corners for a kept photo: the neural detector, the edge
 * detector, what the live camera saw, else the whole photo. */
export async function detectBest(photo: HTMLCanvasElement, hint?: Quad | null): Promise<{ quad: Quad; found: boolean }> {
  const W = photo.width, H = photo.height;
  const m = await detectMl(photo).catch(() => null);
  if (m) return { quad: m, found: true };
  try {
    const s = await loadScanic();
    const cl = await s.scanDocument(photo, { mode: "detect", maxProcessingDimension: 1000, minDetectionConfidence: 0.45 });
    if (cl.success && cl.corners) { const q = toQuad(cl.corners); if (sane(q, W, H)) return { quad: clampQuad(q, W, H), found: true }; }
  } catch {
    // fall through
  }
  if (hint && sane(hint, W, H)) return { quad: clampQuad(hint, W, H), found: true };
  return { quad: insetQuad(W, H, 0.02), found: false };
}
