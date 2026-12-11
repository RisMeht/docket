/*
 * The scanner's eyes, all on the phone (nothing leaves it). Two detectors
 * guess where the page is, and lib/scan/fit picks and sharpens the guess
 * that sits on real edges:
 * - scanic (MIT, github.com/marquaye/scanic): a small WebAssembly edge
 *   detector, good when the page nearly fills the view;
 * - DocCornerNet (scanic-ml, MIT) on ONNX Runtime Web: a neural corner
 *   model, good on busy desks and pages further away. Served from our own
 *   /vendor/scanic-ml and loaded in the background; the live view never
 *   waits for it.
 * Runs in a Web Worker (eye.worker.ts), or on the page where workers can't
 * draw. `base` is the site's origin: inside a worker, relative URLs don't
 * point at the site.
 */
import type { CornerPoints, Scanner as ScanicScanner } from "scanic";
import { FOUND, pick, toGray } from "@/lib/scan/fit";
import type { Quad } from "@/lib/scan/geometry";

export type Surface = OffscreenCanvas | HTMLCanvasElement;
export type Seen = { quad: Quad; score: number } | null;
type MlResult = { success: boolean; corners: CornerPoints | null; score: number | null };
type MlModule = {
  detectDocumentMl: (img: Surface, o: object) => Promise<MlResult>;
  initializeMl: (o: object) => Promise<void>;
};

const toQuad = (c: CornerPoints | null): Quad | null => (c ? ([c.topLeft, c.topRight, c.bottomRight, c.bottomLeft].map((p) => ({ x: p.x, y: p.y })) as Quad) : null);
const sleep = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

export function createEye(base: string) {
  const ML = { assetBaseUrl: `${base}/vendor/scanic-ml/`, modelFetchTimeoutMs: 30_000 };
  let lib: Promise<typeof import("scanic")> | null = null;
  let live: Promise<ScanicScanner> | null = null;
  let ml: Promise<MlModule> | null = null;
  let mlReady = false;

  const loadScanic = () => (lib ??= import("scanic").catch((e) => { lib = null; throw e; }));
  const loadMl = () => (ml ??= (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${base}/vendor/scanic-ml/scanic-mlDetector.js`) as Promise<MlModule>)
    .then(async (m) => { await m.initializeMl(ML); mlReady = true; return m; })
    .catch((e) => { ml = null; throw e; }));

  async function classic(img: Surface, side: number): Promise<Quad | null> {
    live ??= loadScanic().then(async (s) => { const sc = new s.Scanner({ mode: "detect", maxProcessingDimension: 480 }); await sc.initialize(); return sc; }).catch((e) => { live = null; throw e; });
    const r = side <= 480
      ? await (await live).scan(img as HTMLCanvasElement, { mode: "detect", maxProcessingDimension: 480, minDetectionConfidence: 0.3 })
      : await (await loadScanic()).scanDocument(img as HTMLCanvasElement, { mode: "detect", maxProcessingDimension: side, minDetectionConfidence: 0.3 });
    return r.success ? toQuad(r.corners) : null;
  }

  async function neural(img: Surface): Promise<Quad | null> {
    const r = await (await loadMl()).detectDocumentMl(img, { ...ML, minScore: 0 });
    return toQuad(r.corners);
  }

  return {
    warm() {
      void loadScanic().catch(() => null);
      void loadMl().catch(() => null);
    },
    /** Where the page is in this picture, or null. `wait` gives the neural
     * model that long to load (the live view passes 0: it never waits). */
    async see(img: Surface, { hint = null, wait = 0 }: { hint?: Quad | null; wait?: number } = {}): Promise<Seen> {
      const side = Math.max(img.width, img.height);
      const nn = mlReady || wait > 0
        ? Promise.race([neural(img), sleep(mlReady ? 4000 : wait)]).catch(() => null)
        : (void loadMl().catch(() => null), Promise.resolve(null));
      const [c, m] = await Promise.all([classic(img, side).catch(() => null), nn]);
      const g = (img as HTMLCanvasElement).getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
      const px = g.getImageData(0, 0, img.width, img.height);
      const best = pick(toGray(px.data, img.width, img.height), [m, c, hint]);
      return best && best.score >= FOUND ? best : null;
    },
  };
}
