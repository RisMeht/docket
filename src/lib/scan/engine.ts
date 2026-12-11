/*
 * The scanner's page finder, as the camera screen uses it: frames go to the
 * eye worker (lib/scan/eye.ts) and come back as an outline. If the worker
 * can't start, is slow to answer or breaks, the same code runs on the page.
 */
import { createEye, type Seen } from "@/lib/scan/eye";
import { clampQuad, sane, share } from "@/lib/scan/fit";
import { insetQuad, type Quad } from "@/lib/scan/geometry";

export { sane, share, clampQuad };

type Out = { id: number; ok: boolean; seen?: Seen; error?: string };
let worker: Worker | null | undefined;
let local: ReturnType<typeof createEye> | null = null;
let seq = 0;
const waiting = new Map<number, (r: Out) => void>();

const origin = () => (typeof location !== "undefined" ? location.origin : "");
const onPage = () => (local ??= createEye(origin()));

function dropWorker() {
  worker?.terminate();
  worker = null;
  for (const w of waiting.values()) w({ id: -1, ok: false });
  waiting.clear();
  onPage().warm();
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || !new OffscreenCanvas(1, 1).getContext("2d")) return (worker = null);
    worker = new Worker(new URL("./eye.worker.ts", import.meta.url), { type: "module", name: "scan-eye" });
    worker.onmessage = (ev: MessageEvent<Out>) => { const w = waiting.get(ev.data.id); if (w) { waiting.delete(ev.data.id); w(ev.data); } };
    worker.onerror = dropWorker;
    worker.postMessage({ type: "init", base: origin() });
  } catch {
    worker = null;
  }
  return worker;
}

/** Starts the detectors loading while the camera opens. */
export function warmEngine() {
  if (!getWorker()) onPage().warm();
}

async function see(src: HTMLCanvasElement | ImageBitmap, hint: Quad | null, wait: number, limit: number): Promise<Seen> {
  const w = getWorker();
  if (w) {
    const frame = await createImageBitmap(src);
    const id = ++seq;
    const r = await new Promise<Out | null>((res) => {
      waiting.set(id, res);
      w.postMessage({ type: "see", id, frame, hint, wait }, [frame]);
      setTimeout(() => { if (waiting.delete(id)) res(null); }, limit);
    });
    if (r?.ok) return r.seen ?? null;
    if (!r) dropWorker(); // too slow or stuck: use the page from now on
  }
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  c.getContext("2d", { willReadFrequently: true })!.drawImage(src, 0, 0);
  return onPage().see(c, { hint, wait }).catch(() => null);
}

/** The live camera's outline, from a small (≤480 px) copy of the frame. */
export const detectLive = (frame: HTMLCanvasElement): Promise<Seen> => see(frame, null, 0, 5000);

/** The corners for a kept photo: both detectors on a 1000 px copy (the
 * neural one gets up to 3 s to load), checked against what the live camera
 * saw. Never takes long: the live outline, else the whole photo, is used. */
export async function detectBest(photo: ImageBitmap, hint?: Quad | null): Promise<{ quad: Quad; found: boolean }> {
  const W = photo.width, H = photo.height;
  const k = Math.min(1, 1000 / Math.max(W, H));
  try {
    const small = await createImageBitmap(photo, { resizeWidth: Math.round(W * k), resizeHeight: Math.round(H * k), resizeQuality: "medium" });
    const h = hint ? (hint.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad) : null;
    const r = await see(small, h, 3000, 8000);
    small.close();
    if (r) return { quad: clampQuad(r.quad.map((p) => ({ x: p.x / k, y: p.y / k })) as Quad, W, H), found: true };
  } catch {
    // fall through
  }
  if (hint && sane(hint, W, H)) return { quad: clampQuad(hint, W, H), found: true };
  return { quad: insetQuad(W, H, 0.02), found: false };
}
