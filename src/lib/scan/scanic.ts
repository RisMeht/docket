/*
 * The scanner's eyes: scanic (MIT, github.com/marquaye/scanic), a document
 * scanner that runs on the phone. A small WebAssembly edge detector follows
 * the page in the live camera, and a neural corner detector (DocCornerNet,
 * the same idea as ML Kit's) places the corners on the photo that's kept.
 * Its model is served from our own /vendor/scanic-ml, so pages never leave
 * the phone and no outside service is asked for anything.
 */
import type { CornerPoints, Scanner as ScanicScanner } from "scanic";
import { insetQuad, warp, flatSize, type Pixels, type Quad } from "@/lib/scan/geometry";

const ML = { assetBaseUrl: "/vendor/scanic-ml/", modelFetchTimeoutMs: 20_000 };

let lib: Promise<typeof import("scanic")> | null = null;
export const loadScanic = () => (lib ??= import("scanic"));

// scanic loads its neural detector with a relative import the bundler
// leaves alone, so it's served from /vendor/scanic-ml with its runtime and
// model (copied from scanic and scanic-ml, both MIT) and loaded from there.
type MlResult = { success: boolean; corners: CornerPoints | null; score: number | null };
type MlModule = { detectDocumentMl: (img: HTMLCanvasElement, o: typeof ML & { minScore?: number }) => Promise<MlResult>; initializeMl: (o: typeof ML) => Promise<void> };
let ml: Promise<MlModule> | null = null;
const ML_URL = "/vendor/scanic-ml/scanic-mlDetector.js";
const loadMl = () => (ml ??= (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ML_URL) as Promise<MlModule>).catch((e) => { ml = null; throw e; }));

export const toQuad = (c: CornerPoints): Quad => [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft].map((p) => ({ x: p.x, y: p.y })) as Quad;
export const toCorners = (q: Quad): CornerPoints => ({ topLeft: q[0], topRight: q[1], bottomRight: q[2], bottomLeft: q[3] });

/** A quad that's really a page: inside the picture and not a sliver. */
function sane(q: Quad, w: number, h: number): boolean {
  if (q.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < -w * 0.05 || p.y < -h * 0.05 || p.x > w * 1.05 || p.y > h * 1.05)) return false;
  let a = 0;
  for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y; }
  return Math.abs(a) / 2 > w * h * 0.08;
}
const clamp = (q: Quad, w: number, h: number) => q.map((p) => ({ x: Math.max(0, Math.min(w, p.x)), y: Math.max(0, Math.min(h, p.y)) })) as Quad;

let live: Promise<ScanicScanner> | null = null;
/** The live camera's detector: fast, run on a small copy of each frame. */
export async function detectLive(frame: HTMLCanvasElement): Promise<Quad | null> {
  live ??= loadScanic().then(async (s) => { const sc = new s.Scanner({ mode: "detect", maxProcessingDimension: 480 }); await sc.initialize(); return sc; });
  const r = await (await live).scan(frame, { mode: "detect", maxProcessingDimension: 480, minDetectionConfidence: 0.45 });
  if (!r.success || !r.corners) return null;
  const q = toQuad(r.corners);
  return sane(q, frame.width, frame.height) ? q : null;
}

/** Starts loading the neural detector while the student lines up the page. */
export function warmUp() {
  void loadScanic().catch(() => null);
  void loadMl().then((m) => m.initializeMl(ML)).catch(() => null);
}

/** The best corners for a kept photo: the neural detector, then the edge
 * detector, then what the live camera saw, then the whole photo. */
export async function detectBest(photo: HTMLCanvasElement, hint?: Quad | null): Promise<Quad> {
  const W = photo.width, H = photo.height;
  try {
    const s = await loadScanic();
    const ml = await loadMl().then((m) => m.detectDocumentMl(photo, { ...ML, minScore: 0.55 })).catch(() => null);
    if (ml?.success && ml.corners && (ml.score ?? 1) >= 0.55) { const q = toQuad(ml.corners); if (sane(q, W, H)) return clamp(q, W, H); }
    const cl = await s.scanDocument(photo, { mode: "detect", maxProcessingDimension: 1000, minDetectionConfidence: 0.45 });
    if (cl.success && cl.corners) { const q = toQuad(cl.corners); if (sane(q, W, H)) return clamp(q, W, H); }
  } catch {
    // fall through to the hint
  }
  if (hint && sane(hint, W, H)) return clamp(hint, W, H);
  return insetQuad(W, H, 0);
}

/** The page cut out and flattened (scanic's perspective warp). */
export async function flatten(photo: HTMLCanvasElement, q: Quad, maxSide = 2200): Promise<Pixels> {
  try {
    const s = await loadScanic();
    const r = await s.extractDocument(photo, toCorners(q), { output: "imagedata" });
    if (r.output && typeof r.output === "object" && "data" in r.output) {
      const img = r.output as ImageData;
      if (Math.max(img.width, img.height) <= maxSide) return { data: img.data, width: img.width, height: img.height };
      const k = maxSide / Math.max(img.width, img.height);
      const a = document.createElement("canvas"); a.width = img.width; a.height = img.height;
      a.getContext("2d")!.putImageData(img, 0, 0);
      const b = document.createElement("canvas"); b.width = Math.round(img.width * k); b.height = Math.round(img.height * k);
      const g = b.getContext("2d")!; g.drawImage(a, 0, 0, b.width, b.height);
      const d = g.getImageData(0, 0, b.width, b.height);
      return { data: d.data, width: d.width, height: d.height };
    }
  } catch {
    // our own warp below
  }
  const d = photo.getContext("2d")!.getImageData(0, 0, photo.width, photo.height);
  const { w, h } = flatSize(q, maxSide);
  return warp({ data: d.data, width: d.width, height: d.height }, q, w, h);
}
