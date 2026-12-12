import { refinePhoto, renderPage, type Rendered, type RenderJob } from "@/lib/scan/render";
import type { Quad } from "@/lib/scan/geometry";

/* Sends pages to the scan worker, one at a time, newest wishes first per
 * page; falls back to the page itself where workers can't use canvases. */
let worker: Worker | null | undefined;
let seq = 0;
type Reply = { blob?: Blob; width?: number; height?: number; quad?: Quad };
const waiting = new Map<number, { res: (r: Reply) => void; rej: (e: unknown) => void }>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || !new OffscreenCanvas(1, 1).getContext("2d")) return (worker = null);
    worker = new Worker(new URL("./scan.worker.ts", import.meta.url), { type: "module", name: "scan" });
    worker.onmessage = (ev: MessageEvent<Reply & { id: number; ok: boolean; error?: string }>) => {
      const m = ev.data;
      const w = waiting.get(m.id);
      if (!w) return;
      waiting.delete(m.id);
      if (m.ok) w.res(m);
      else w.rej(new Error(m.error));
    };
    worker.onerror = () => {
      for (const w of waiting.values()) w.rej(new Error("worker"));
      waiting.clear();
      worker?.terminate();
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

function ask(w: Worker, msg: object, transfer: Transferable[]): Promise<Reply> {
  const id = ++seq;
  return new Promise<Reply>((res, rej) => {
    waiting.set(id, { res, rej });
    w.postMessage({ id, ...msg }, transfer);
    // A worker that never answers (seen on some phones) mustn't leave a page
    // spinning: after 10 s, give up on it and work here instead.
    setTimeout(() => {
      if (!waiting.has(id)) return;
      waiting.delete(id);
      worker?.terminate();
      worker = null;
      rej(new Error("slow"));
    }, 10_000);
  });
}

/** Renders a page. The source bitmap is copied, not given away, so the
 * caller keeps it for re-cropping and other filters. */
export async function render(job: RenderJob): Promise<Rendered> {
  const w = getWorker();
  if (!w) return renderPage(job);
  const source = await createImageBitmap(job.source);
  return ask(w, { job: { ...job, source } }, [source])
    .then((r) => ({ blob: r.blob!, width: r.width!, height: r.height! }))
    .catch(() => renderPage(job));
}

/** Corners made exact on the full photo, off the main thread. */
export async function refineCorners(photo: ImageBitmap, quad: Quad): Promise<Quad> {
  const w = getWorker();
  if (!w) return refinePhoto(photo, quad);
  const source = await createImageBitmap(photo);
  return ask(w, { refine: { source, quad } }, [source]).then((r) => r.quad ?? quad).catch(() => quad);
}
